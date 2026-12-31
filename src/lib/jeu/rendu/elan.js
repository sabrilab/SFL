// L'élan d'un corps : de combien il se penche, s'assied et ouvre les bras quand il pousse, quand il freine et quand il
// coupe sa course (22/12, Bola : « atteindre un niveau FIFA », « avoir la même structure et même meilleur »).
//
// Un corps qui accélère tient en équilibre parce qu'il penche : à l'équilibre, la ligne de ses appuis à son bassin fait
// avec la verticale un angle de atan(a / g), 42° pour les 9 m/s² d'un départ, 58° pour les 16 m/s² d'un arrêt net. Un vrai
// joueur en prend un tiers à la moitié avec le corps entier, le reste avec ses pieds (posés loin, à l'opposé) et avec son
// bassin, qui descend. Avant, le corps ne prenait que 13 à 18° et ne descendait que de 6 cm : il démarrait debout et
// s'arrêtait comme une planche.
// (29/12) Et ses pieds : où ils se posent, combien de temps ils restent, c'est EQUILIBRE, plus bas, que lit rendu/jambes.js.
//
//   · elanCorps : ces lois, sans ressort (rendu/animateur.js les filtre) ;
//   · creerChoc : le buste qui continue sa course quand un autre corps arrête le bassin ;
//   · creerArrets : l'arrêt d'un joueur lancé, joué par une vraie capture (stop, et son miroir stop_r pour l'autre pied) :
//     le pied qui est en l'air se plante loin devant, le bassin s'assied, le buste passe par-dessus, puis il se relève. Le
//     corps, lui, avance comme la simulation le veut : la capture dit seulement la pose, et le pied se plante là où il
//     faudra que le corps s'arrête (suite, lu par rendu/jambes.js).
//
// Sans three ni DOM ; aucune allocation par image.
import { CLIPS } from '../sim/clips.js';
import { CORPS } from '../sim/constantes.js';

const DEG = Math.PI / 180, G = 9.81;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const part = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const lisse = (x) => x * x * (3 - 2 * x);
const ecartCap = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Les parts de l'angle d'équilibre que prend le corps, et ce que prennent les genoux et les bras. */
export const PENTES = {
  pousse: 0.5, frein: 0.42,                     // le corps entier : vers l'avant, en arrière
  // (31/12, un match filmé : ton joueur virait comme un patineur, les jambes parties au dehors, le buste et la tête droits comme un piquet)
  // dans le virage, il penche D'UN BLOC : mesuré sur les captures de course en courbe, 4 à 5 m/s² de côté, appuis, buste et tête à 24°,
  // l'angle d'équilibre. Le nôtre n'en prenait que la moitié. couche (rad) : ce qu'il ne dépasse pas ; coupeG : la part du gardien, comme avant
  coupe: 1.1, couche: 35 * DEG, coupeG: 0.52, tete: 0.5, // tete : ce que sa tête garde de cette pente (ses yeux restent presque à l'horizontale)
  dosPousse: 0.2, dosFrein: 0.04,               // le buste, au-dessus : il s'engage au départ ; il se replie quand les jambes freinent
  // (24/12, Bola : « quand on accélère ») déjà lancé, il accélère encore : du trot au sprint, son buste ne plongeait que de 9° ; les deux ou
  // trois premiers pas se font couché. seuil m/s² : ce qu'il met encore à pleine vitesse ne compte pas ; corps, dos : les parts en plus
  relance: { seuil: 1.2, corps: 0.6, dos: 0.6 },
  depart: 40 * DEG, course: 12 * DEG, engage: 0.55, // le buste dans la capture du départ ; ce qu'on en garde lancé ; et de plus, par rad d'équilibre
  brasCoupe: 28 * DEG, brasFrein: 16 * DEG,     // les bras qui s'ouvrent
  // (25/12, à côté de FC Mobile : « assis ») la simulation donne 9 m/s² au moindre pas : il s'asseyait de 7 cm pour s'arrêter de marcher, et
  // partait couché, genoux hauts, pour se décaler d'un mètre. Sous 0,8 m/s, on n'y met que `lent` de la pente et rien des genoux ; tout, à 3,4
  force: [0.8, 3.4], lent: 0.4,
};
/** De 0 (il marche) à 1 (il court) : ce que demande de force l'allure v (m/s), celle qu'il quitte ou celle qu'il veut. */
export const forceAllure = (v) => lisse(part(v, PENTES.force[0], PENTES.force[1]));

/**
 * Les cibles du corps. al (vers l'avant), at (vers sa gauche) : m/s² ; start : la part du cycle de départ, qui porte déjà sa
 * propre pente (rendu/animateur.js) ; lance : de 0 (il part de l'arrêt) à 1 (il courait déjà). Écrit out : bascule (+ en avant), roule (+ vers sa droite), dos (le buste sur le bassin),
 * redresse (de combien relever la capture du départ), assis (m), gauche et droite (les bras).
 * (25/12) vite, de 0 à 1 : ce que son allure demande de force (forceAllure).
 */
export function elanCorps(al, at, start, lance, out, vite = 1, gardien = false) {
  const P = PENTES, av = al > 0 ? Math.atan(al / G) : 0, ar = al < 0 ? Math.atan(-al / G) : 0, lat = Math.atan(Math.abs(at) / G);
  const re = lance * Math.atan(Math.max(0, al - P.relance.seuil) / G) * (1 - start);
  out.bascule = av * P.pousse * (1 - start) + re * P.relance.corps - ar * P.frein;
  out.roule = -Math.sign(at) * (gardien ? lat * P.coupeG : P.couche * Math.tanh((lat * P.coupe) / P.couche));
  out.dos = av * P.dosPousse * (1 - start) + re * P.relance.dos + ar * P.dosFrein;
  out.redresse = start * Math.max(0, P.depart - P.course - P.engage * av);
  out.assis = assisPour(al * (1 - start), at) * vite;
  const f = P.brasFrein * part(-al, 3, 13) * vite, d = P.lent + (1 - P.lent) * vite;
  out.bascule *= d; out.roule *= d; out.dos *= d;
  out.gauche = P.brasCoupe * part(-at, 2, 13) + f; out.droite = P.brasCoupe * part(at, 2, 13) + f;
  return out;
}

/**
 * (25/12, Bola : « regarde tout ce qui ne fait pas naturel ») Les captures du demi-tour et de l'arrêt viennent d'un joueur lancé à fond :
 * le bassin y tombe à 50 cm du sol, le buste couché à 63°, et le nôtre faisait pareil pour se retourner en marchant.
 *   · profondeur : la capture le descend de `bas` (m), il allait à v (m/s) → de combien il descend vraiment ;
 *   · penche : le buste est à `a` de la verticale (rad) → l'angle qu'il garde.
 *   · (31/12) demi : dans un demi-tour en pleine course (0 à 1). Il restait couché à 49°, le temps d'être vu ; cinq vraies captures de coureurs
 *     qui se retournent, lancés à 4 ou 5 m/s, ne passent jamais 38° : [libre, plus] pour lui.
 */
export const PROFOND = { lent: 0.12, vite: 0.32, v: [2, 7], libre: 32 * DEG, plus: 14 * DEG, demi: [22 * DEG, 10 * DEG] };
export const profondeur = (bas, v) => { const P = PROFOND, m = P.lent + (P.vite - P.lent) * part(v, P.v[0], P.v[1]); return bas > 0 ? m * (1 - Math.exp(-bas / m)) : bas; };
export const penche = (a, demi = 0) => { const P = PROFOND, l = P.libre + (P.demi[0] - P.libre) * demi, p = P.plus + (P.demi[1] - P.plus) * demi; return a > l ? l + p * (1 - Math.exp(-(a - l) / p)) : a; };

/**
 * (29/12, Bola : « beaucoup plus humaines. Beaucoup plus naturelles ») L'équilibre. Un corps n'accélère que par ses pieds : sur la durée d'un pas,
 * a = g × (son centre de masse − son appui) / la hauteur de ce centre. Il se pose donc derrière lui pour pousser, devant pour freiner, au dehors
 * pour tourner, de 10 cm par m/s² ; son bassin descend pour laisser la place à ses jambes, et il se penche autour de ses hanches. Mesuré sur 96
 * captures : elles suivent cette loi à 0,8 m/s² près ; nos joueurs, à 3,2, les pieds toujours sous eux : des marionnettes qu'on tire.
 *   haut (m) : la hauteur du centre de masse ; pivot (m) : celle des hanches, autour desquelles il se penche ; tient : la part de ce pivot ;
 *   pose : la part de la loi que prend la place où un pied se pose, quand il pousse, freine, tourne ; max (m) : au plus loin ;
 *   quitte : au freinage, le pied repart plus tôt, avant de passer derrière lui, de cette part de la loi, et de `tot` de son appui au plus ;
 *   vol (s) : ses deux pieds en l'air ce temps-là de plus, haut0 (m) et talon (rad) : le pied passe au ras de l'herbe et se pose du talon ; debut (m/s²) :
 *   de rien à tout ; assis (m/s², m/s², m) : d'où à où, et de combien, le bassin descend ; pousse : la part qu'en prend un départ ;
 *   vers : de quelle part de son vol à quelle part le pied prend la place que la loi lui donne ; suit (rad/s) : le ressort de cette place, qui ne
 *   saute jamais d'une image à l'autre ; quitteSol et revient : au freinage, la part de sa foulée dont le pied part d'abord vers l'arrière, puis
 *   revient devant lui ; tendue : il ne se pose pas plus loin que cette part de sa jambe (à bout de jambe, le genou tremblait), cheville (m) :
 *   la hauteur de sa cheville dans ce compte ; (31/12) place (rad/s) : le ressort de cette place au sol, devant et de côté ensemble, quand il change de cap
 */
export const EQUILIBRE = {
  haut: 0.95, pivot: 0.85, tient: 0.85,
  // ((31/12, lot 66) pousse : 0,5 avant. De vrais coureurs filmés qui accélèrent se posent presque aussi loin devant que les autres, 1 cm de moins par m/s² ; c'est leur corps qui se penche)
  pose: { pousse: 0.28, frein: 1.15, cote: 0.85 }, max: { pousse: 0.3, frein: 0.46, cote: 0.42 },
  quitte: 1.25, tot: 0.64, vol: 0.05, haut0: 0.065, talon: -9 * DEG, debut: [0.8, 3],
  vers: [0.12, 0.83], suit: 20, place: 22, quitteSol: 0.6, revient: 0.8, tendue: 0.975, cheville: 0.1,
  assis: [0.6, 6, 0.15], pousse: 0.85,
  ressort: 26, // rad/s : l'accélération que suivent ses pieds et son bassin
};
/** De combien (m) le bassin descend pour cette accélération : al vers l'avant, at de côté (m/s²). */
export const assisPour = (al, at) => { const E = EQUILIBRE; return E.assis[2] * part(Math.hypot(al > 0 ? al * E.pousse : al, at), E.assis[0], E.assis[1]); };

/** Le choc : ce qu'une vitesse perdue d'un coup (un corps en heurte un autre) donne au buste. */
export const CHOC = {
  jambes: 8,              // m/s² : ce que ses jambes prennent pendant le choc ; le reste, c'est le buste
  levier: 0.45, w: 9.5, zeta: 0.6, // m : la hauteur du buste ; rad/s, sans unité : le ressort du dos, qui dépasse une fois
  bras: 0.9, genoux: 0.16, // rad de bras par rad de buste ; m de bassin par rad de buste
};
/**
 * Le buste continue sa course quand le bassin est arrêté (22/12 : deux joueurs lancés s'arrêtaient l'un contre l'autre debout
 * et droits, de 5,6 à 1,1 m/s en une image). maj(vx, vz, dt, saut, touche) : la vitesse du corps (repère du jeu), et si un autre
 * corps le touche → c.x, c.z : de combien (rad) le buste part vers x et vers z.
 */
export function creerChoc() {
  const c = { x: 0, z: 0, vx: 0, vz: 0, px: null, pz: 0 };
  c.maj = (vx, vz, dt, saut, touche) => {
    if (saut || dt <= 0) { if (saut) { c.x = c.z = c.vx = c.vz = 0; } c.px = vx; c.pz = vz; return c; }
    if (c.px != null && touche) {
      const dx = c.px - vx, dz = c.pz - vz, d = Math.hypot(dx, dz), e = d - CHOC.jambes * dt;
      if (e > 0) { c.vx += ((dx / d) * e) / CHOC.levier; c.vz += ((dz / d) * e) / CHOC.levier; }
    }
    c.px = vx; c.pz = vz;
    if (!c.x && !c.z && !c.vx && !c.vz) return c;
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, k = CHOC.w * CHOC.w, a = 2 * CHOC.zeta * CHOC.w;
    for (let i = 0; i < n; i++) { c.vx += (-k * c.x - a * c.vx) * h; c.vz += (-k * c.z - a * c.vz) * h; c.x += c.vx * h; c.z += c.vz * h; }
    if (Math.abs(c.x) + Math.abs(c.z) < 1e-3 && Math.abs(c.vx) + Math.abs(c.vz) < 1e-2) c.x = c.z = c.vx = c.vz = 0;
    return c;
  };
  return c;
}

/** La part du temps qu'un pied reste au sol pendant un départ, à la vitesse s : il pousse longtemps, puis de moins en moins. */
export const appuiDepart = (s) => clamp(0.5 - 0.05 * s, 0.2, 0.48);

/** Les réglages de l'arrêt. */
export const ARRET = {
  vMin: 1.7, vMax: 4.9,   // m/s : entre ces vitesses, la capture prend la main (au-dessus, les derniers pas de course freinent encore)
  frein: 5,               // m/s² : il freine pour de bon
  axe: 35 * DEG,          // sa course et son cap : la même direction, à cet angle près
  face: 45 * DEG,         // ce qu'il regarde est devant lui, à cet angle près (sinon il s'arrête de côté, sim/corps.js)
  tot: 0.045, tard: 0.02, // s : le pied qui va se planter doit avoir encore ce temps-là ; et la capture l'attend de tant au plus
  tourne: 38 * DEG,       // au-delà, il se tourne déjà vers autre chose : la course reprend la main
  sortie: 0.96,           // la part de la capture où il est de nouveau debout
};
/** Le premier appui d'un clip pour ce pied (part du clip) : là où il se plante. */
const plante = (nom, pied) => CLIPS[nom]?.appuis?.[pied]?.find(([a]) => a > 0.05)?.[0] ?? 0.2;

/**
 * L'arrêt d'un joueur de champ. maj(e, s, dPhase, dt) → null, ou { nom, t } (le clip et son temps) ; suite : de combien (m) le pied
 * qui se plante doit aller plus loin (+) ou moins loin (−) que dans la capture, le long de la course (dx, dz).
 */
export function creerArrets() {
  const A = { nom: null, t: 0, cap: 0, suite: 0, dx: 0, dz: 1, clip: { nom: null, t: 0 } };
  function maj(e, s, dPhase, dt) {
    if (A.nom) {
      A.t += dt;
      const c = CLIPS[A.nom];
      const reparti = !e.stoppe && (s > 0.5 || (e.aLong ?? 0) > 1.5);
      if (e.saut || e.balle || e.mode !== 'loco' || reparti || Math.abs(ecartCap(e.cap - A.cap)) > ARRET.tourne || A.t >= c.dur * ARRET.sortie) { A.nom = null; A.suite = 0; return null; }
    } else {
      if (e.saut || e.balle || !e.stoppe || e.mode !== 'loco' || s < ARRET.vMin || s > ARRET.vMax || (e.aLong ?? 0) > -ARRET.frein || !CLIPS.stop) return null;
      if (Math.abs(ecartCap(Math.atan2(e.vx, e.vz) - e.cap)) > ARRET.axe || Math.abs(ecartCap(e.ecartR ?? 0)) > ARRET.face) return null;
      // le pied qui se plantera : celui qui est en l'air et se pose le premier, s'il a encore le temps d'aller loin devant
      const x = e.phase - Math.floor(e.phase), xg = x < 0.5 ? x + 0.5 : x, pied = x < 0.5 && CLIPS.stop_r ? 1 : 0, nom = pied ? 'stop_r' : 'stop';
      const reste = (1 - (pied || x >= 0.5 ? xg : x)) / Math.max(1, dPhase), tp = plante(nom, pied) * CLIPS[nom].dur;
      if (reste < ARRET.tot || reste > tp + ARRET.tard) return null;
      A.nom = nom; A.t = Math.max(0, tp - reste); A.cap = e.cap; A.pied = pied; A.dx = e.vx / s; A.dz = e.vz / s;
    }
    // où le corps s'arrêtera, et où la capture s'arrête : le pied se plante de la différence plus loin
    const c = CLIPS[A.nom], tp = plante(A.nom, A.pied) * c.dur, av = Math.max(0, tp - A.t);
    const vp = Math.max(0, s - CORPS.frein * av), n = c.n - 1, i = Math.round((tp / c.dur) * n);
    A.suite = clamp((vp * vp) / (2 * CORPS.frein) - (c.root[n * 2 + 1] - c.root[i * 2 + 1]), -0.4, 0.3) * (A.t < tp + 0.05 ? 1 : 0);
    A.clip.nom = A.nom; A.clip.t = A.t;
    return A.clip;
  }
  return { maj, etat: A };
}
