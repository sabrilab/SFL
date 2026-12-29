// La fête du but (23/12, Bola : « un jeu triple A, avec des animations similaires à FC Mobile et à FIFA »). Avant, le buteur
// s'arrêtait là où il était, les pieds plantés, et rejouait une capture ; un partenaire levait le pouce ; les huit autres attendaient.
//
// Maintenant, un but se fête en quatre temps (m.fete, avancé par monde.js pendant la phase « but ») :
//   0. il finit son geste, il se relève s'il est tombé ; il comprend ;
//   1. il court vers un endroit choisi pour lui (choisirLieu) : de la place devant, près d'une ligne ou d'un coin, personne sur son chemin
//      ni devant la caméra, le soleil sur son visage ; les bras déjà pris par sa joie ;
//   2. sa fin de course : une glissade sur les genoux ou sur le ventre, la roue, un salto, un saut qui se retourne vers nous (dessinés,
//      rendu/fetes.js : ici, leur trajet), ou il s'arrête face à nous, les bras croisés, les doigts au ciel, un cœur avec les mains… ;
//   3. il tient, ses partenaires arrivent sur lui ; deux ou plus, ils sautent tous ensemble.
// (24/12 : dix-huit fins au lieu de huit. Quatre se font à plusieurs, avec : à plat ventre et à la barque, ses partenaires plongent ou
// s'assoient près de lui ; au berceau, ils se mettent en ligne et bercent avec lui. Une équipe ne refait pas une fin tant qu'elle n'en a pas
// fait la moitié d'autres.)
// (25/12 : vingt-trois. Deux se font à deux, corps contre corps (porte, surLeDos : fete-duo.js) ; à la photo, le buteur met un genou à terre et
// les trois autres se serrent derrière ; au cireur, il pose le pied sur la cuisse du premier arrivé, qui lui cire sa chaussure ; chut, un doigt sur
// la bouche. Le pack de captures que Bola a repéré en compte soixante : refait à notre façon, jamais copié.)
// Les autres vivent aussi : ses trois partenaires courent à lui et prennent chacun une place autour (de côté ou derrière, jamais entre lui
// et la caméra), l'équipe battue baisse la tête, les mains sur les hanches ou sur la tête, et repart vers son camp en marchant. Les deux
// gardiens ont leurs réactions à eux (sim/gardien-*.js) : ici, ils ne bougent pas.
//
// Ce que le haut du corps en montre s'appelle une humeur (j.humeur : { nom, t0, c, i }), dessinée par rendu/gestuelle.js ; elle ne change
// rien au jeu. Une équipe encore menée ne fait pas la roue : le poing, ou les doigts au ciel, et on repart. Dans la rue (18 × 9,2 m), pas
// de place pour tout ça : le geste sur place d'avant (monde.js).
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne : les deux appareils voient la même fête).
import { BX, BZ, CORPS, LB, PAS, TERRAIN, butDe, sens } from './constantes.js';
import { cadence, clamp, enrouler, lancerGeste } from './corps.js';
import { CHOIX, DUOS, autourDuDuo, pasAttend, pasSaute, quiDuo, versLui } from './fete-duo.js';
import { courbe } from './figures.js';
import { phasePied } from './foulee.js';
import { aller, contourner } from './ia.js';
import { ouIlFinit, surSaLancee } from './lancee.js';
import { LIEUX } from './lieux.js';
import { acos, atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180, SPRINT = 0.32; // (part du sprint, dans sa course)

/** Les réglages (s, m, m/s). */
export const FETE = {
  comprend: 0.12,    // après le but, avant qu'il parte (25/12 : 0,3 avant, après avoir pilé ; il le sait avant tout le monde, et il court déjà)
  coupe: 0.72,       // la caméra passe près de lui (rendu/camera.js)
  auSol: 2.6,        // s'il est encore au sol, la télé l'attend jusque-là (match.js)
  v: 5.9,            // il court
  tient: 2.75,       // après sa fin de course, ce que dure encore la fête (24/12 : 2,15 avant ; un second plan, rendu/camera.js)
  max: 8,            // au plus, du but à la fin
  sort: 0.46,        // la fin : un volet passe devant l'image, le ralenti ou le coup d'envoi commencent dessous (match.js)
  passe: 1.1,        // on peut passer la suite à partir de là ; l'adversaire humain de celui qui fête attend un peu plus (attend)
  attend: 3.4,
  serre: 0.215,      // le rayon de son corps contre un partenaire qui le prend dans ses bras (contacts.js, demeler)
  arrive: 0.27,      // … et tant que celui-là marche encore vers sa place : il ne passe pas entre les jambes d'un autre
  rab: [1.3, 0.9],   // (29/12) un partenaire est encore en route, tout près : la fête garde ce temps-là devant elle, et l'attend tant de secondes au plus
};

/**
 * Les fins de course. loin : ce qu'elle parcourt à FETE.v ; axe : d'où la caméra la regarde, de l'axe de sa course vu de là où elle finit (deg,
 * d'un côté ou de l'autre) ; d, h : à combien elle est, sa hauteur ; court : les bras pendant la course ; dessin : le trajet
 * du corps, écrit ici ([s, part de sa vitesse]) et tourné vers la caméra (tourne : [s, part]) ; tient : ce que dure la fête ensuite ;
 * cadre : comment la caméra le tient (rendu/camera.js, CADRES_FETE) ; seul : combien de temps ses partenaires lui laissent la place, une
 * fois arrivé (s : qu'on voie ce qu'il montre) ; dos : il finit le dos à la caméra, son nom vers nous.
 *
 * avec (24/12) : ses partenaires ne viennent pas le prendre dans leurs bras, ils finissent comme lui, chacun à sa place : places, comptées
 * de la sienne et du cap où il finit ([à sa gauche, devant lui], m) ; ecart : de combien (rad) leur course peut être de travers ; tour : de
 * combien ils se tournent en glissant (deg) ; assis : ce que fait celui qui n'arrive pas dans l'axe (il vient à pied, et s'assoit) ;
 * debout : ils viennent à pied, se tournent comme lui et font le même geste, au même instant ; gestes (25/12) : ou chacun le sien, par place ; la
 * première est au milieu, au plus près de lui, et les autres se tiennent à celui qui y est (il en faut un par place) ; caps : où chacun est tourné,
 * compté de lui (deg), et les places, du côté que la caméra ne voit pas.
 *
 * apres (25/12) : il s'arrête d'abord (pose : ce que font ses bras), et c'est de là qu'il fait son dessin, tant de temps après (s) ; attend : ou quand
 * celui de la première place, qui a commencé le sien (SUITES), en est à apres ; il l'attend tant de temps au plus (s).
 * profil (25/12) : il finit de côté, à tant de la caméra (deg), à sa gauche ou à sa droite. marge : à combien des lignes il s'arrête au plus près (m).
 *
 * duo (25/12) : il la fait avec un des siens (sim/fete-duo.js).
 */
export const FINS = {
  // la glissade sur les genoux : trois mètres et demi, le buste en arrière, les bras ouverts
  genoux: {
    aGenoux: true, loin: 3.6, axe: [12, 26], d: 3.25, h: 0.82, court: ['cOuverts', 'cDoigt', 'cAvion'],
    dessin: { duree: 1.12, fini: 1.05, vitesse: [[0, 1], [0.12, 0.965], [0.26, 0.9], [0.5, 0.65], [0.8, 0.325], [1, 0.1], [1.12, 0]], tourne: [[0.2, 0], [1.1, 1]], tour: 14 },
  },
  // le saut qui se retourne : il retombe face à nous, les jambes écartées, les bras jetés vers le bas
  volte: {
    cadre: 'cote', loin: 2.45, axe: [112, 138], d: 4.1, h: 1.05, court: ['cDoigt', 'cPoing'],
    dessin: { duree: 1.15, fini: 0.95, vitesse: [[0, 1], [0.09, 0.82], [0.17, 0.44], [0.69, 0.42], [0.8, 0.17], [0.95, 0.03], [1.15, 0]], tourne: [[0.06, 0], [0.17, 0.1], [0.66, 0.96], [0.8, 1]], tour: 180, pied: true },
  },
  // le saut, le poing au ciel, puis deux pas et le poing encore
  poing: {
    loin: 4.05, axe: [20, 48], d: 3.55, h: 1.15, court: ['cPoing', 'cDoigt'],
    dessin: { duree: 1.5, fini: 1.25, vitesse: [[0, 1], [0.15, 0.78], [0.63, 0.75], [0.83, 0.5], [1.04, 0.22], [1.25, 0.05], [1.5, 0]], tourne: [[0.6, 0], [1.3, 1]], tour: 42 },
  },
  // (24/12) le plongeon sur le ventre : cinq mètres de glissade, puis il se relève sur les genoux
  ventre: {
    aGenoux: true, bas: true, cadre: 'bas', loin: 5.1, axe: [14, 30], d: 3.6, h: 0.62, court: ['cOuverts', 'cAvion'], tient: 3,
    avec: { places: [[0.86, -0.42], [-0.86, -0.5], [1.74, -0.75], [-1.74, -0.7]], ecart: 0.85, tour: 32 },
    dessin: { duree: 2.55, fini: 2.3, vitesse: [[0, 1], [0.2, 1], [0.42, 0.95], [0.52, 0.8], [0.8, 0.5], [1.1, 0.25], [1.4, 0.08], [1.62, 0], [1.83, -0.02], [1.97, -0.13], [2.15, -0.14], [2.3, -0.03], [2.4, 0], [2.55, 0]], tourne: [[0.5, 0], [1.4, 1]], tour: 16 },
  },
  // la roue : vue de côté, il retombe face à nous, les bras au ciel
  roue: {
    cadre: 'cote', loin: 4.8, axe: [90, 80], d: 4.3, h: 1.1, court: ['cOuverts', 'cAvion'],
    dessin: { duree: 1.55, fini: 1.25, vitesse: [[0, 0.97], [0.15, 0.93], [0.28, 0.9], [0.38, 0.78], [0.5, 0.7], [0.72, 0.69], [0.9, 0.56], [1.04, 0.38], [1.18, 0.17], [1.36, 0.02], [1.55, 0]], tourne: [[0.12, 0], [0.28, 0.2], [0.38, 0.55], [0.48, 0.86], [0.58, 1]], tour: 90, fixe: true, pied: true },
  },
  // le salto avant : l'appel à deux pieds, le corps se ferme et tourne, il retombe tourné vers nous
  salto: {
    cadre: 'cote', loin: 4.45, axe: [38, 58], d: 4.2, h: 1.15, court: ['cPoing', 'cAvion'],
    dessin: { duree: 1.6, fini: 1.35, vitesse: [[0, 1], [0.13, 0.94], [0.3, 0.82], [0.42, 0.55], [1, 0.51], [1.1, 0.3], [1.3, 0.05], [1.45, 0], [1.6, 0]], tourne: [[0.42, 0], [1, 1]], tour: 58 },
  },
  // la barque : il glisse assis, les pieds devant, et rame ; les autres s'assoient derrière lui et rament avec lui
  barque: {
    cadre: 'barque', loin: 4.75, axe: [84, 96], cote: -1, d: 5.2, h: 0.85, court: ['cOuverts', 'cPoing'], tient: 3.6,
    avec: { places: [[0, -0.98], [0, -1.96], [0, -2.94]], ecart: 0.75, tour: 45, assis: 'assise' },
    dessin: { duree: 1.75, fini: 1.5, vitesse: [[0, 0.98], [0.2, 0.95], [0.42, 0.86], [0.52, 0.76], [0.8, 0.5], [1.1, 0.24], [1.35, 0.06], [1.5, 0], [1.75, 0]], tourne: [[0.5, 0], [1.3, 1]], tour: 10 },
  },
  // et celles où il s'arrête
  bras: { loin: 1.5, axe: [6, 20], d: 3.1, h: 1.35, court: ['cOuverts', 'cAvion'] },
  ciel: { loin: 1.5, axe: [10, 30], d: 3.5, h: 1.05, court: ['cDoigt', 'cOuverts'] },
  oreille: { loin: 1.5, axe: [14, 34], d: 3.1, h: 1.35, court: ['cOreille', 'cAvion'] },
  chut: { loin: 1.5, axe: [6, 22], d: 2.9, h: 1.42, court: ['cOreille', 'cOuverts'], seul: 1.35, tient: 3.1 }, // (25/12)
  ouverts: { loin: 1.5, axe: [6, 24], d: 3.5, h: 1.15, court: ['cAvion', 'cOuverts'] },
  badge: { loin: 1.5, axe: [10, 28], d: 3, h: 1.38, court: ['cBadge', 'cPoing'] },
  // (24/12) seul : ce que ses partenaires lui laissent avant de le prendre (s), qu'on voie ce qu'il fait
  rage: { loin: 1.5, axe: [6, 24], d: 3.3, h: 1.05, court: ['cPoing', 'cOuverts'], seul: 1.05, tient: 3 },
  coeur: { loin: 1.5, axe: [6, 20], d: 2.9, h: 1.4, court: ['cAvion', 'cOuverts'], seul: 1.25, tient: 3 },
  dodo: { loin: 1.5, axe: [8, 24], d: 2.9, h: 1.42, court: ['cOuverts', 'cDoigt'], seul: 1.25, tient: 3 },
  epaules: { loin: 1.5, axe: [8, 24], d: 3, h: 1.4, court: ['cBadge', 'cOreille'], seul: 1.2, tient: 3 },
  // le nom sur son maillot : il passe devant nous et nous tourne le dos, les pouces par-dessus les épaules ; les autres arrivent par là
  dos: { dos: true, cadre: 'cote', loin: 1.5, axe: [122, 104], d: 3.2, h: 1.5, court: ['cOuverts', 'cAvion'], seul: 1.3, tient: 3.1 },
  // le berceau : les siens s'alignent de chaque côté, face à nous, et bercent avec lui
  berceau: { cadre: 'ligne', loin: 1.5, axe: [4, 14], d: 4, h: 1.25, court: ['cOuverts', 'cAvion'], tient: 3.5, avec: { places: [[0.84, -0.06], [-0.84, -0.06], [1.66, -0.2], [-1.66, -0.2]], debout: true } },
  // (25/12) la photo tous ensemble : arrêté face à nous, il fait un grand pas et met un genou à terre ; les siens se rangent derrière lui,
  // celui du milieu les bras sur les épaules des deux autres
  photo: {
    cadre: 'photo', loin: 1.5, axe: [4, 14], d: 4.2, h: 1.15, court: ['cOuverts', 'cMontre'], tient: 3.4, pose: 'ouverts', apres: 0.3,
    avec: { places: [[0, -0.47], [0.61, -0.41], [-0.61, -0.41]], debout: true, gestes: ['auMilieu', 'aCote', 'aCote'] },
    dessin: { duree: 1, fini: 0.92, vitesse: [[0, 0], [1, 0]], tourne: [[0, 0], [0.5, 1]] },
  },
  // (25/12) le cireur : de profil, il montre sa chaussure ; un des siens met un genou à terre devant lui, la prend sur sa cuisse et la fait briller ;
  // un autre vient derrière son épaule, le troisième regarde faire
  cireur: {
    cadre: 'cireur', profil: 78, marge: 2.7, loin: 1.5, axe: [4, 16], d: 3.9, h: 1.15, court: ['cMontre', 'cOuverts'], tient: 3.4, pose: 'montrePied', apres: 0.38, attend: 2.8,
    avec: { places: [[0, 1.36], [0.42, -0.56], [0.8, 0.62]], caps: [180, -28, -78], debout: true, gestes: ['cire', 'accolade', 'applaudit'] },
    dessin: { duree: 1, fini: 0.6, vitesse: [[0, 0], [1, 0]], tourne: [[0, 0], [0.4, 1]] },
  },
  // (25/12) à deux : il lui saute dans les bras (sim/fete-duo.js)
  ...DUOS,
};
/** Ce qu'un des siens fait pour lui, et qui n'est pas une fin de course de buteur : il s'assoit dans la barque (sa place est derrière ses pieds) ; il met un genou à terre et lui cire la chaussure. */
const SUITES = {
  assise: { devant: 0.42, dessin: { duree: 1, fini: 0.95, vitesse: [[0, 0], [1, 0]], tourne: [[0, 0], [0.7, 1]] } },
  cire: { dessin: { duree: 1, fini: 0.92, vitesse: [[0, 0], [1, 0]], tourne: [[0, 0], [0.4, 1]] } },
};
const TOUTES = Object.keys(FINS), MENE = ['poing', 'ciel', 'badge', 'rage'];
/** Au coup de sifflet final (sim/final.js) : pas de course de buteur, il crie sa joie et les siens sont là. */
const FINALE = ['ciel', 'poing', 'ouverts', 'genoux'];

/**
 * Les places des partenaires autour de lui, comptées de l'axe de la caméra (rad), et leur distance (m). (25/12) À trois : un de chaque côté, à sa
 * hauteur, et le dernier derrière, la tête par-dessus son épaule ; en retrait des deux côtés, ils étaient à trois sur la même place.
 */
const PLACES = { 1: [[1.7, 0.46]], 2: [[-1.65, 0.46], [1.65, 0.46]], 3: [[-1.6, 0.46], [3, 0.56], [1.6, 0.46]] };
/** (23/12 : 64 cm d'un axe à l'autre, ils se tenaient à bout de bras. À genoux, ses jambes repliées derrière lui : on reste un peu plus loin.) */
const A_GENOUX = { cote: 0.12, dos: 0.4 };
/** Les longueurs de course essayées (m ; au sifflet final, plus courtes), et de combien en combien on tourne (24 directions). */
const LONGS = [5, 6.4, 7.8, 9.2], COURTES = [3.4, 4.4, 5.6], VERS_LUI = [3.4, 4.6, 6, 7.6], CAPS = 24;
/** Le soleil des lieux en plein air (lieux.js), vu d'en haut (rendu/lumiere.js) : un visage tourné par là est éclairé. */
const SOLEIL = { x: 0.56, z: -0.83 };

const ecart = (ax, az, bx, bz, px, pz) => {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, u = clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1);
  return hypot(ax + dx * u - px, az + dz * u - pz);
};

/**
 * (24/12) Ce que voit la caméra, d'elle (cx, cz) à celui qu'elle filme (tx, tz) : de combien (m) le joueur en (px, pz) est dedans ; V reçoit le
 * côté par où il en sort. Au premier plan, il remplirait l'image : la zone y est aussi large qu'elle ; plus près de l'autre, juste ce qui le cacherait.
 */
const VUE = { x: 0, z: 0, nx: 0, nz: 0 }, SUIT = 0.42; // (SUIT : la part de son chemin que fait la caméra, rendu/camera.js)
function dansLeChamp(cx, cz, tx, tz, px, pz) {
  const vx = tx - cx, vz = tz - cz, L = hypot(vx, vz) || 1, nx = vx / L, nz = vz / L, qx = px - cx, qz = pz - cz, u = (qx * nx + qz * nz) / L, e = qx * nz - qz * nx;
  if (u < -0.08 || u > 1 - 0.7 / L) return -9;
  const g = e >= 0 ? 1 : -1; VUE.x = nz * g; VUE.z = -nx * g; VUE.nx = nx; VUE.nz = nz;
  return 0.5 + (u < 0.55 ? 2.3 * u : 1.265 - 1.6 * (u - 0.55)) - Math.abs(e);
}
/** Un partenaire n'entre pas dans l'image par devant : s'il y est, il en sort par le côté ; s'il y va, il la longe. */
function horsChamp(F, B, o, it) {
  if (F.etape > 3 || !F.cx) return;
  const ox = SUIT * (B.p.x - F.fx), oz = SUIT * (B.p.z - F.fz);
  for (let k = 0; k < 2; k++) {
    const q = dansLeChamp(F.cx + ox, F.cz + oz, k ? F.fx : B.p.x, k ? F.fz : B.p.z, o.p.x, o.p.z); if (q < -0.45) continue;
    if (q > 0) { const x = VUE.x + 0.35 * VUE.nx, z = VUE.z + 0.35 * VUE.nz, l = hypot(x, z); it.dx = x / l; it.dz = z / l; it.allure = Math.max(it.allure ?? 0, 0.92); return; }
    const c = it.dx * VUE.x + it.dz * VUE.z; if (c >= 0) continue;
    const x = it.dx - c * VUE.x, z = it.dz - c * VUE.z, l = hypot(x, z); if (l > 0.12) { it.dx = x / l; it.dz = z / l; } else { it.dx = VUE.nx; it.dz = VUE.nz; }
  }
}

/**
 * De quelle longueur doit être sa course pour qu'il s'élance à sa place (m), parti à v m/s vers elle : trois mètres pour lancer ses jambes, et un
 * pas de plus quand c'est un pied précis qui l'envoie. (24/12 : après un but marqué à l'arrêt, une roue sur trois partait trop tard et
 * finissait dans la barrière)
 */
const elan = (N, v) => (N.dessin && N.apres == null ? N.loin * 0.82 + 2.9 * Math.max(0, 1 - (v / 4.8) * (v / 4.8)) + (N.dessin.pied ? 1 : 0.2) : 0);
/** (24/12) À combien de l'objectif posé en (cx, cz) une barrière entre dans l'image, quand il regarde (fx, fz) : plus près que BARRE, sa barre blanche la mange. */
export const BARRE = 2.5;
export function barreDevant(cx, cz, fx, fz) {
  const l = hypot(fx - cx, fz - cz) || 1, vu = (a, n) => { const e = acos(clamp(n / l, -1, 1)) - 0.56; return e >= 1.55 ? 99 : a / cos(Math.max(0, e)); };
  return Math.min(vu(BX - cx, fx - cx), vu(BX + cx, cx - fx), vu(BZ - cz, fz - cz), vu(BZ + cz, cz - fz));
}
/** Où il finit, d'où on le regarde : la direction, la longueur et le côté de la caméra les moins gênés. Rend false s'il n'y a pas la place. */
function choisirLieu(m, F, j) {
  const N = FINS[F.nom], s = hypot(j.v.x, j.v.z), cap = s > 1.2 ? atan2(j.v.x, j.v.z) : j.cap, zb = butDe(1 - j.e), dehors = !!LIEUX[m.terrain]?.soleil, marge = N.marge ?? 1.7;
  // (25/12) les autres courent encore : là où leur lancée les mène, à mi-chemin (sa course) et au bout (la fin)
  for (const o of m.joueurs) { const M = (o._ou ??= [{ x: 0, z: 0 }, { x: 0, z: 0 }]); ouIlFinit(o, 0.55, M[0]); ouIlFinit(o, 1, M[1]); }
  let mieux = Infinity, avec = -1, bord = 0;
  for (let k = 0; k < CAPS; k++) {
    const h = (k * 2 * Math.PI) / CAPS, ux = sin(h), uz = cos(h), tourne = Math.abs(enrouler(h - cap)) / Math.PI;
    for (const L of F.finale ? COURTES : N.duo ? VERS_LUI : LONGS) {
      const D = L + N.loin * 0.35, fx = j.p.x + ux * D, fz = j.p.z + uz * D;
      if (Math.abs(fx) > BX - marge || Math.abs(fz) > LB - marge || D < elan(N, s * Math.max(0, cos(h - cap)))) continue;
      let c0 = (s > 2 ? 1 : 0.55) * tourne + (tourne > 0.8 && s > 3 ? 0.5 : 0) + 0.09 * Math.abs(D - (F.finale ? 4.8 : N.duo ? 6 : 7.6)) + 0.55 * clamp((4.6 - Math.abs(fx)) / 4.6, 0, 1) + (Math.abs(fz - zb) > 13 ? 0.3 : 0);
      for (const o of m.joueurs) {
        if (o === j || o.absent) continue;
        c0 += 0.6 * clamp((1.5 - ecart(j.p.x, j.p.z, fx, fz, o._ou[0].x, o._ou[0].z)) / 0.9, 0, 1) * (o.gardien ? 1.4 : 1);
        // (24/12) ceux qui vont finir comme lui lui courent après : il ne part pas vers eux
        if (N.avec && o.e === j.e && !o.gardien) c0 += 0.3 * clamp(((o.p.x - j.p.x) * ux + (o.p.z - j.p.z) * uz - 0.35 * D) / 2, 0, 1);
      }
      if (N.duo) c0 += quiDuo(m, j, fx, fz, D); // (à deux : là où l'un des siens sera avant lui)
      const qui = CHOIX.i;
      if (c0 >= mieux || (N.duo && qui < 0)) continue;
      for (const a of N.axe) for (const cote of N.cote ? [N.cote] : [1, -1]) {
        const b = h + cote * a * DEG, cx = fx + sin(b) * N.d, cz = fz + cos(b) * N.d;
        if (Math.abs(cx) > BX - 0.55 || Math.abs(cz) > BZ - 1.2 || (Math.abs(cx) < 2.9 && Math.abs(cz) > LB - 1.2)) continue;
        // (personne entre elle et lui, ni pendant sa course ni à la fin ; le soleil de face ; le but derrière lui)
        let c1 = c0 + 0.22 * m.rng.fetes.u();
        for (const o of m.joueurs) {
          if (o === j || o.absent) continue;
          c1 += 0.8 * clamp(0.4 + dansLeChamp(cx, cz, fx, fz, o._ou[1].x, o._ou[1].z), 0, 1) + 0.6 * clamp(0.4 + dansLeChamp(cx + SUIT * (j.p.x - fx), cz + SUIT * (j.p.z - fz), j.p.x, j.p.z, o._ou[0].x, o._ou[0].z), 0, 1);
        }
        const vx = sin(b), vz = cos(b), barre = barreDevant(cx, cz, fx, fz);
        c1 += 0.7 * clamp((BARRE - barre) / 1.2, 0, 1);
        // (de profil : tourné du côté où l'un des siens sera le premier)
        const tg = N.profil ? tard(m, j, N, fx, fz, b, 1, D) : 0, td = N.profil ? tard(m, j, N, fx, fz, b, -1, D) : 0; c1 += 0.45 * clamp(Math.min(tg, td), 0, 2);
        if (dehors) c1 += 0.42 * (0.5 - 0.5 * (vx * SOLEIL.x + vz * SOLEIL.z));
        const gx = fx, gz = fz - zb, gl = hypot(gx, gz) || 1; c1 += 0.2 * (0.5 - 0.5 * (vx * gx + vz * gz) / gl);
        if (c1 < mieux) { mieux = c1; F.fx = fx; F.fz = fz; F.cx = cx; F.cz = cz; F.cam = b; F.h = h; F.long = D; avec = qui; bord = tg <= td ? 1 : -1; }
      }
    }
  }
  if (N.profil && mieux < Infinity && (F.u < 0.5 ? 1 : -1) !== bord) F.u = 1 - F.u; // (rendu/camera.js lit ce côté dans F.u)
  if (N.duo && avec >= 0) F.duo = { i: avec, x: F.fx, z: F.fz, pret: false };
  return mieux < Infinity;
}

/** (25/12) Où il se tourne, vu d'en haut (rad) : vers la caméra, à l'angle b ; ou de côté, à sa gauche ou à sa droite (rendu/camera.js tourne du même côté). */
const profil = (F, N, b) => enrouler(b + (F.u < 0.5 ? 1 : -1) * N.profil * DEG);
/** De combien (s) le premier des siens à pouvoir être devant lui, tourné du côté g, y serait après lui, qui court D m. */
function tard(m, j, N, fx, fz, b, g, D) {
  const h = b + g * N.profil * DEG, r = N.avec.places[0][1], x = fx + sin(h) * r, z = fz + cos(h) * r; let t = 9;
  for (const o of m.joueurs) if (o.e === j.e && o !== j && !o.gardien && !o.absent) t = Math.min(t, parDerriere(fx, fz, b, o._ou[0].x, o._ou[0].z, x, z) / 6);
  return t - D / 5.4;
}
/**
 * (25/12) De (x, z) à une place (px, pz) près de lui (en fx, fz), sans lui passer devant (b : l'angle de la caméra) ni lui rentrer dedans : tout
 * droit, ou par derrière lui. Renvoie la longueur du chemin ; PAR : où aller d'abord.
 */
const PAR = { x: 0, z: 0, tout: true };
function parDerriere(fx, fz, b, x, z, px, pz) {
  const sn = sin(b), cs = cos(b), g = (x - fx) * cs - (z - fz) * sn, av = (x - fx) * sn + (z - fz) * cs, gp = (px - fx) * cs - (pz - fz) * sn, ap = (px - fx) * sn + (pz - fz) * cs;
  PAR.x = px; PAR.z = pz; PAR.tout = g * gp >= 0 || av + ((ap - av) * g) / (g - gp) < -0.8;
  if (PAR.tout) return hypot(px - x, pz - z);
  PAR.x = fx - 1.15 * sn; PAR.z = fz - 1.15 * cs; return hypot(PAR.x - x, PAR.z - z) + hypot(px - PAR.x, pz - PAR.z);
}

/** Le trajet d'une fin dessinée, qui finit à reste m d'ici : un point par pas de jeu, tout droit ; tour : de combien il se tourne (rad). */
function tracer(N, s0, reste, tour) {
  const D = N.dessin, n = Math.round(D.duree / PAS), P = { n, out: 0, s0, x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
  let A = 0, B = 0;
  const w = (t) => { const u = clamp(t / 0.15, 0, 1); return u * u * (3 - 2 * u); };
  for (let i = 0; i < n; i++) { const t = (i + 0.5) * PAS, f = s0 * courbe(D.vitesse, t) * PAS; A += f; B += f * w(t); }
  const k = clamp((reste - A) / (B || 1), -0.17, 0.17);
  let z = 0;
  for (let i = 0; i <= n; i++) { const t = (i + 0.5) * PAS; P.z[i] = z; P.cap[i] = tour * courbe(D.tourne, i * PAS); z += s0 * courbe(D.vitesse, t) * (1 + k * w(t)) * PAS; }
  return P;
}

/** Combien de foulées il fera encore, en accélérant, avant l'endroit d'où sa fin de course l'amène à sa place (à reste m d'ici). */
function foulees(j, s, reste, loin) {
  const vc = CORPS.vCourse + SPRINT * (CORPS.vSprint - CORPS.vCourse), h = 0.04; let v = s, d = reste, n = 0;
  for (let i = 0; i < 80 && d > loin * (v / FETE.v); i++) { v += CORPS.a0 * Math.max(0, 1 - v / (1.08 * vc)) * h; d -= v * h; n += cadence(v, false) * h; }
  return n;
}

const HUMEUR = (m, nom, c = 1, i = null, retard = 0) => ({ nom, t0: m.t + retard, c, i });
/** Change son humeur (la même ne recommence pas). */
function humeur(m, j, nom, c = 1, i = null, retard = 0) { if (j.humeur?.nom !== nom || j.humeur.i !== i) j.humeur = HUMEUR(m, nom, c, i, retard); }

/** Un but vient d'être marqué (monde.js, but) : qui le fête, comment. finale : c'est la victoire (sim/final.js). */
export function ouvrirFete(m, j, finale = false) {
  if (TERRAIN.cle === 'rue') return null;
  const E = m.score[j.e], A = m.score[1 - j.e], R = m.rng.fetes, der = (m.derniereFete ??= [null, null]);
  // (menée de deux buts ou plus, une équipe ne fait pas la roue ; et aucune ne refait une de ses dernières)
  const L = finale ? FINALE : E < A ? MENE : TOUTES, vues = (der[j.e] ?? []).slice(0, Math.floor(L.length / 2)), siens = m.joueurs.filter((o) => o.e === j.e && o !== j && !o.gardien && !o.absent).length,
    nom = m.feteVoulue ?? R.choix(L.filter((n) => !vues.includes(n) && siens >= (FINS[n].avec?.gestes?.length ?? 0))); // (la photo se fait à quatre)
  der[j.e] = [nom, ...(der[j.e] ?? [])].slice(0, 9);
  return (m.fete = {
    j: j.i, e: j.e, nom, etape: 0, t: 0, tE: 0, attend: 0, passe: false,
    fx: j.p.x, fz: j.p.z, cx: 0, cz: 0, cam: 0, h: j.cap, long: 0, ux: 0, uz: 0, ph: [0, 0], tFin: 9, copains: null, saute: null, duo: null, milieu: null, arrete: false, plante: false, u: R.u(), v: R.u(), finale,
  });
}

/** Il part : l'endroit, la caméra, ce que font ses bras, et ce que chacun fait pendant ce temps. */
function partir(m, F, j) {
  let ok = choisirLieu(m, F, j);
  if (!ok && FINS[F.nom].duo) { F.nom = 'poing'; ok = choisirLieu(m, F, j); } // (personne pour la fête à deux)
  if (!ok) { F.nom = 'ouverts'; ok = choisirLieu(m, F, j); }
  if (!ok) {
    // (coincé : il fête là où il est, face au milieu du terrain)
    const b = atan2(-j.p.x, -j.p.z); F.fx = j.p.x; F.fz = j.p.z; F.cam = b; F.h = b; F.long = 0;
    F.cx = j.p.x + sin(b) * 3.3; F.cz = j.p.z + cos(b) * 3.3;
  }
  const N = FINS[F.nom], s = hypot(j.v.x, j.v.z);
  F.etape = 1; F.tE = 0; F.dt0 = F.t;
  F.tFin = F.t + F.long / (0.9 * FETE.v) + 0.55 - 0.05 * s + (N.dessin ? 0.25 : 0.2);
  F.cote = sin(F.cam - F.h) >= 0 ? 1 : -1; F.face = N.dos ? enrouler(F.cam + Math.PI) : N.profil ? profil(F, N, F.cam) : F.cam;
  humeur(m, j, N.court[Math.floor(F.u * N.court.length) % N.court.length], F.v < 0.5 ? 1 : -1, null, 0.05);
  // ses partenaires : chacun prend la place de son côté, du plus près au plus loin
  const P = [];
  for (const o of m.joueurs) if (o.e === j.e && o !== j && !o.gardien && !o.absent) P.push(o);
  const lat = (o) => (o.p.x - F.fx) * cos(F.face) - (o.p.z - F.fz) * sin(F.face), dist = (o) => hypot(o.p.x - F.fx, o.p.z - F.fz);
  P.sort((a, b) => dist(a) - dist(b) || a.i - b.i); P.length = Math.min(P.length, 3);
  const rang = new Map(P.map((o, k) => [o.i, k]));
  P.sort((a, b) => lat(a) - lat(b) || a.i - b.i);
  const Q = PLACES[P.length] ?? [];
  F.copains = P.map((o, k) => {
    const [a0, r] = Q[k], a = P.length === 3 && k === 1 && lat(o) < 0 ? -a0 : a0, q = rang.get(o.i);
    return { i: o.i, a, r, rang: q, depart: F.t + 0.06 + 0.13 * q + 0.12 * m.rng.fetes.u(), arrive: F.tFin + 0.15 + 0.3 * q, la: false, pres: null, gagne: 0, geste: m.rng.fetes.u(), duo: F.duo?.i === o.i };
  });
  for (const o of m.joueurs) if (o.e !== j.e) { o._fete = { u: m.rng.fetes.u(), v: m.rng.fetes.u() }; }
}

/** De combien tourner autour de lui pour aller de l'angle a à l'angle b (comptés de la caméra), sans passer entre elle et lui. */
const tourner = (a, b) => (a * b >= 0 ? b - a : (a >= 0 ? 1 : -1) * (2 * Math.PI - Math.abs(a) - Math.abs(b)));
/** (29/12) La longueur (m) du chemin de (x, z) à la place (px, pz), en faisant le tour du groupe par derrière (RANG, seRanger). */
function autourDeLui(F, x, z, px, pz) {
  const K = RANG, gx = F.fx - sin(F.hf) * K.recul, gz = F.fz - cos(F.hf) * K.recul, ang = (u, v) => enrouler(atan2(u - gx, v - gz) - F.hf);
  return Math.abs(hypot(x - gx, z - gz) - K.r) + K.r * Math.abs(tourner(ang(x, z), ang(px, pz)));
}
/**
 * Ceux qui finissent comme lui (24/12) : du plus près au plus loin, chacun prend la place vers laquelle il court déjà, s'il en est assez loin pour
 * s'élancer et que sa course n'est pas trop de travers. Les autres : à la barque, la place suivante, à pied ; sinon, ils viennent à lui
 * comme d'habitude (rendus).
 */
function suivre(m, F, A, file) {
  const sn = sin(F.hf), cs = cos(F.hf), N = FINS[F.nom], k = A.caps ? (sin(F.cam - F.hf) >= 0 ? -1 : 1) : 1; // (caps : k, le côté que la caméra ne voit pas ; 1, sa gauche)
  const P = A.places.map(([g, v], q) => ({ q, x: F.fx + sn * v + cs * g * k, z: F.fz + cs * v - sn * g * k, h: A.caps ? enrouler(F.hf + k * A.caps[q] * DEG) : F.hf, cote: Math.sign(g * k), assis: false, ux: 0, uz: 0, ph: [9, 9] }));
  const reste = [];
  if (A.caps) {
    // (25/12, le cireur) la première place à celui qui peut y être le premier, puis les autres
    const loin = (C, S) => parDerriere(F.fx, F.fz, F.cam, m.joueurs[C.i].p.x, m.joueurs[C.i].p.z, S.x, S.z), L = [...file];
    for (const S of P) { let q = 0; for (let i = 1; i < L.length; i++) if (loin(L[i], S) < loin(L[q], S) - 1e-6) q = i; if (L.length) L.splice(q, 1)[0].suit = S; }
    for (const C of L) { C.suit = null; reste.push(C); }
    return reste;
  }
  if (A.gestes) {
    // (25/12, la photo) de sa gauche à sa droite, dans l'ordre où ils sont déjà : personne ne croise personne
    // (29/12 : chacun fait le tour par derrière (seRanger), personne ne passe entre la caméra et lui. Rangés d'après leur seul côté, trois copains
    // venus du même côté se croisaient : celui de devant devait faire le tour des deux autres, et n'arrivait jamais. La place du milieu, celle qui
    // lance la pose, est à celui qui peut y être le premier ; les côtés, à qui fait le moins long tour)
    const long = (C, S) => { const o = m.joueurs[C.i]; return autourDeLui(F, o.p.x, o.p.z, S.x, S.z); }, L = [...file], Pm = P.find((S) => !S.q), Pc = P.filter((S) => S.q);
    if (L.length > 1) { let q = 0; for (let i = 1; i < L.length; i++) if (long(L[i], Pm) < long(L[q], Pm) - 1e-6) q = i; L.splice(q, 1)[0].suit = Pm; }
    if (L.length > 1 && Math.max(long(L[0], Pc[1]), long(L[1], Pc[0])) < Math.max(long(L[0], Pc[0]), long(L[1], Pc[1])) - 1e-6) Pc.reverse();
    else if (L.length === 1 && long(L[0], Pc[1]) < long(L[0], Pc[0]) - 1e-6) Pc.reverse();
    for (const C of L) { C.suit = Pc.shift() ?? null; if (!C.suit) reste.push(C); }
    return reste;
  }
  for (const C of file) {
    const o = m.joueurs[C.i]; let q = -1, c0 = 1e9;
    for (let i = 0; i < P.length; i++) {
      const dx = P[i].x - o.p.x, dz = P[i].z - o.p.z, d = hypot(dx, dz), e = Math.abs(enrouler(atan2(dx, dz) - F.hf));
      if (!A.debout && (d < N.loin * 0.68 || d > 17 || e > A.ecart)) continue;
      if (P[i].cote * ((o.p.x - F.fx) * cs - (o.p.z - F.fz) * sn) < -0.35) continue; // (il ne coupe pas la route de celui qui glisse)
      const c = A.debout ? d : d + 4 * e; if (c < c0) { c0 = c; q = i; }
      if (A.assis) break; // (la barque se remplit de l'avant vers l'arrière)
    }
    C.suit = q < 0 ? null : P.splice(q, 1)[0]; if (q < 0) reste.push(C);
  }
  if (!A.assis) return reste;
  for (const C of reste) { C.suit = P.shift() ?? null; if (C.suit) C.suit.assis = true; }
  return reste.filter((C) => !C.suit);
}
/** On sait où et quand il s'arrête : du plus près au plus loin, chacun de ses partenaires prend la place libre la plus proche de lui. */
function attendre(m, F) {
  // (à deux : l'autre est déjà dans ses bras ; ceux qui restent se mettent derrière, du côté que la caméra ne voit pas)
  const L = F.copains?.filter((C) => !C.duo), PL = F.duo ? autourDuDuo(3, F.cote, surSonDos(F)) : null; if (!L?.length) return;
  for (const C of L) { const o = m.joueurs[C.i], dx = o.p.x - F.fx, dz = o.p.z - F.fz; C.d = hypot(dx, dz); C.ou = enrouler(atan2(dx, dz) - F.face); }
  const file = [...L].sort((A, B) => A.d - B.d || A.i - B.i), avec = FINS[F.nom].avec, viennent = avec ? suivre(m, F, avec, file) : file;
  // (à côté de lui, un autre a plongé : les places qui restent sont derrière lui, ou de l'autre côté)
  const pris = file.filter((C) => C.suit).map((C) => Math.sign(sin(F.hf - F.face)) * C.suit.cote || 0), libres = (viennent.length < file.length ? PLACES[3].filter(([a]) => !pris.includes(Math.abs(a) > 2.4 ? 0 : Math.sign(a))) : PL ? PL.slice(0, L.length) : PLACES[L.length]).map((q) => q.slice());
  // (29/12) À qui quelle place : le partage qui fait arriver le dernier le plus tôt, toutes les façons essayées (six au plus). Avant, le plus
  // près se servait d'abord, puis le suivant : quand les trois venaient du même côté, le dernier héritait de la place d'en face, et il lui
  // fallait les deux tiers du tour du groupe pour y aller (il n'y arrivait pas avant la fin). On compte sa course, puis son tour par derrière.
  const qui = viennent.slice(0, libres.length), place = (C, [a]) => (Math.abs(a) > 2.4 && C.ou < 0 ? -Math.abs(a) : a);
  const temps = (C, q) => Math.max(0, C.d - 1.6) / VENIR.va[0] + (1.3 * Math.abs(tourner(C.ou, place(C, q)))) / VENIR.va[1];
  let mieux = null, pire = 1e9, somme = 1e9; const essai = [], prises = libres.map(() => false);
  const essayer = (k, p, t) => {
    if (k === qui.length) { if (p < pire - 1e-6 || (p < pire + 1e-6 && t < somme - 1e-6)) { pire = p; somme = t; mieux = essai.slice(); } return; }
    for (let i = 0; i < libres.length; i++) if (!prises[i]) { const e = temps(qui[k], libres[i]); prises[i] = true; essai[k] = i; essayer(k + 1, Math.max(p, e), t + e); prises[i] = false; }
  };
  essayer(0, 0, 0);
  // (son rang : l'ordre dans lequel ils seront là, le premier entre le premier)
  const ordre = qui.map((C, k) => ({ C, q: libres[mieux[k]], e: temps(C, libres[mieux[k]]) })).sort((A, B) => A.e - B.e || A.C.i - B.C.i);
  ordre.forEach(({ C, q }, k) => {
    const [a, r] = q; C.a = place(C, q); C.r = r + (FINS[F.nom].aGenoux ? (Math.abs(a) > 2.4 ? A_GENOUX.dos : A_GENOUX.cote) : 0); C.rang = k; C.arrive = F.tFin + 0.1 + 0.28 * k + (FINS[F.nom].seul ?? 0) + (surSonDos(F) ? 1.3 : 0);
  });
}
/** (25/12) À deux, c'est l'autre qui saute sur le dos du buteur (fete-duo.js, dos). */
const surSonDos = (F) => !!F.duo && !!FINS[F.nom].duo.dos;
/** Il est arrivé, il tient : la fête dure encore FETE.tient (sauf si quelqu'un l'a passée). */
function tenir(m, F) { F.etape = 3; F.tE = 0; if (!F.passe) m.phaseT = FINS[F.nom].tient ?? FETE.tient; }
/** (25/12) Il finit son dernier pas en commençant son geste : de là où il est, à la vitesse qu'il a, jusqu'à S, en 0,4 s. */
function amener(P, j, S, c) {
  const T = 0.4, sn = sin(j.cap), cs = cos(j.cap), dx = S.x - j.p.x, dz = S.z - j.p.z, vx = j.v.x * T, vz = j.v.z * T;
  for (let i = 0; i <= P.n; i++) {
    const u = Math.min(1, (i * PAS) / T), k = u * u * (3 - 2 * u), q = u * (1 - u) * (1 - u), X = k * dx + q * vx, Z = k * dz + q * vz;
    P.x[i] = c * (X * cs - Z * sn); P.z[i] += X * sn + Z * cs;
  }
}
/** Où il se tourne à la fin : vers la caméra, de l'autre côté, s'il nous montre son dos, ou de profil. */
const devant = (F, N) => (N.dos ? { x: 2 * F.fx - F.cx, z: 2 * F.fz - F.cz } : N.profil ? { x: F.fx + 4 * sin(F.face), z: F.fz + 4 * cos(F.face) } : { x: F.cx, z: F.cz });
/** Un geste dessiné, fait sur place : il se tourne de a en le faisant. avec : celui qu'il touche (son numéro). */
function surPlace(j, F, nom, N, a, c, u, avec = null, vers = null) {
  const plan = tracer(N, 0, 0, a * c); if (vers) amener(plan, j, vers, c);
  lancerGeste(j, 'fete', { type: 'fete', fin: 1e9, donnees: { fete: nom, plan, c, h0: j.cap, dcap: 0, v0: 0, cam: enrouler(F.cam - j.cap), variante: u, tF: F.t, avec, F: { phase: [[0, 0.1], [1, 0.1]] } } });
  j.humeur = null;
}
/** Le buteur : la course, la fin, la tenue. */
function pasButeur(m, F, j) {
  const it = j.int, N = FINS[F.nom], s = hypot(j.v.x, j.v.z);
  if (F.etape === 0) {
    // (il finit de frapper, ou se relève d'un ciseau : la pause l'attend, trois secondes au plus)
    if (F.finale && F.t > 0.06) humeur(m, j, 'acclame', F.v < 0.5 ? 1 : -1);
    if (F.t < (F.finale ? 0.6 : FETE.comprend)) return;
    if (j.mode === 'loco' || j.mode === 'frein') { partir(m, F, j); return; }
    F.attend += PAS;
    if (F.attend > 3) { F.nom = 'ouverts'; F.etape = 3; F.tE = 0; }
    return;
  }
  const dx = F.fx - j.p.x, dz = F.fz - j.p.z, d = hypot(dx, dz);
  if (F.etape === 1 && F.duo && !surSonDos(F)) {
    // (25/12) vers celui qui l'attend (fete-duo.js) ; s'il n'y arrive pas, il ouvre les bras, et l'autre est le premier à le serrer
    const q = versLui(m, F, j);
    if (q === 'part') { F.etape = 2; F.tE = 0; F.tFin = F.t + N.dessin.fini; attendre(m, F); m.ev('fete', { j: j.i, nom: F.nom }); }
    else if (q) { for (const C of F.copains) C.duo = false; F.duo = null; F.nom = 'ouverts'; F.fx = j.p.x + 0.4 * j.v.x; F.fz = j.p.z + 0.4 * j.v.z; F.tFin = F.t + 0.6; }
    return;
  }
  if (F.etape === 1) {
    const g = phasePied(j.phase, 0), r = phasePied(j.phase, 1), poseG = F.tE > 0 && g < F.ph[0] - 0.5, poseD = F.tE > 0 && r < F.ph[1] - 0.5;
    F.ph[0] = g; F.ph[1] = r;
    if (N.dessin && !N.duo && N.apres == null) {
      const loin = N.loin * (s / FETE.v), h = atan2(j.v.x, j.v.z);
      // (lancé vers sa place, il ne change plus de cap : passé trop loin, il ne fait pas demi-tour)
      if (!F.ux || (d > loin * 1.06 && d > 1)) { F.ux = dx / (d || 1); F.uz = dz / (d || 1); }
      it.dx = F.ux; it.dz = F.uz; it.allure = 1; it.sprint = SPRINT;
      if (d > loin * 1.06) contourner(m, j, it);
      if (j.mode !== 'loco') return;
      const reste = dx * F.ux + dz * F.uz, droit = Math.abs(enrouler(atan2(F.ux, F.uz) - h)) < (reste > loin ? 0.16 : 0.35);
      const pied = N.dessin.pied ? (enrouler(F.cam - h) >= 0 ? 0 : 1) : -1, veut = pied < 0 ? poseG || poseD : pied ? poseD : poseG;
      // (il règle ses pas pour que le bon pied se pose là d'où sa fin de course l'amène à sa place)
      if (s > 1.5 && reste > loin) {
        const tours = foulees(j, s, reste, N.loin), n = pied < 0 ? 0.5 : 1, x = phasePied(j.phase, Math.max(0, pied)) + tours, e = x - n * Math.round(x / n), lim = pied < 0 ? 0.2 : 0.3;
        if (tours > 0.05) j.rythme = clamp(-e / tours, -lim, lim) || 1e-4;
      }
      if (veut && s > 4.3 && reste <= loin * 1.16 && reste > loin * 0.7 && droit) {
        // (24/12) dévié par quelqu'un, il finit parfois à un mètre de l'endroit prévu : le vrai devient sa place, les siens viennent là ; la caméra,
        // elle, garde l'ancien pour repère (ax, az), son image ne saute pas
        const long = tracer(N, s, reste, 0), D = long.z[long.n]; F.ax = F.fx; F.az = F.fz; F.fx = j.p.x + sin(h) * D; F.fz = j.p.z + cos(h) * D;
        F.cam = F.face = atan2(F.cx - F.fx, F.cz - F.fz);
        const c = poseG ? 1 : -1, T = N.dessin.tour * DEG, tour = enrouler(F.cam - h), a = N.dessin.fixe ? c * T : clamp(tour, -T, T);
        lancerGeste(j, 'fete', { type: 'fete', fin: 1e9, donnees: { fete: F.nom, plan: tracer(N, s, reste, a * c), c, h0: h, dcap: enrouler(j.cap - h), v0: s, cam: tour, variante: F.v, tF: F.t, F: { phase: [[0, 0.1], [1, 0.1]] } } });
        F.etape = 2; F.tE = 0; j.humeur = null; F.tFin = F.t + N.dessin.fini; F.hf = h + a; attendre(m, F);
        m.ev('fete', { j: j.i, nom: F.nom });
      } else if (F.tE > 3.4 || (F.long && reste < loin * 0.7)) { F.nom = 'ouverts'; if (reste < 0.5 * s) { F.fx = j.p.x + 0.5 * j.v.x; F.fz = j.p.z + 0.5 * j.v.z; } } // (trop tard pour s'élancer : il s'arrête là, les bras ouverts)
      return;
    }
    // il s'arrête là, et se tourne vers la caméra
    aller(j, it, F.fx, F.fz, FETE.v); contourner(m, j, it);
    it.regard = devant(F, N);
    if (d < 1.5 + 0.16 * s || F.tE > 3.4) { humeur(m, j, N.pose ?? F.nom, F.cote); m.ev('fete', { j: j.i, nom: F.nom }); F.etape = 2; F.tE = 0; F.tFin = F.t + 0.55; F.hf = F.face; attendre(m, F); }
    return;
  }
  if (F.etape === 2) {
    if (N.apres != null && !j.g) {
      // (25/12) debout, face à nous : il fait son geste sur place
      const a = enrouler(F.face - j.cap); aller(j, it, F.fx, F.fz, 2.5); it.regard = devant(F, N); j.serre = FETE.serre;
      if (N.attend) {
        // (le cireur : arrêté un peu avant ou un peu après, c'est là que les siens viennent ; il lève le pied quand l'autre a presque posé son
        // genou ; personne ne vient ? il ouvre les bras, et les siens sont là)
        if (!F.arrete && s < 0.25 && Math.abs(a) < 0.25 && F.tE > 0.3) {
          const ex = j.p.x - F.fx, ez = j.p.z - F.fz; F.arrete = true; F.ax = F.fx; F.az = F.fz; F.fx = j.p.x; F.fz = j.p.z;
          for (const C of F.copains ?? []) if (C.suit) { C.suit.x += ex; C.suit.z += ez; }
        }
        const o = m.joueurs[F.copains?.find((C) => C.suit?.q === 0)?.i], g = o?.g;
        if (g?.type === 'fete') { if (g.t >= N.apres && j.mode === 'loco') surPlace(j, F, F.nom, N, a, sin(F.cam - F.face) >= 0 ? 1 : -1, F.v, o.i); }
        else if (F.tE > N.attend) { F.nom = 'ouverts'; F.face = F.hf = F.cam; F.tE = 0.6; F.tFin = F.t; for (const C of F.copains ?? []) C.suit = null; j.humeur = null; attendre(m, F); }
        return;
      }
      if ((F.tE > N.apres && s < 0.35 && Math.abs(a) < 0.3 && j.mode === 'loco') || F.tE > 1.8) {
        // (29/12) arrêté vingt centimètres avant l'endroit prévu, c'est là qu'il met son genou à terre : les places des siens le suivent. Avant,
        // elles restaient où elles étaient : celui du milieu n'avait plus la sienne, et poussait devant lui le buteur à genoux, qui glissait
        const ex = j.p.x - F.fx, ez = j.p.z - F.fz; F.fx = j.p.x; F.fz = j.p.z;
        for (const C of F.copains ?? []) if (C.suit) { C.suit.x += ex; C.suit.z += ez; }
        surPlace(j, F, F.nom, N, a, F.cote, F.v); F.plante = !!N.avec?.debout; // (plante : les siens ne le poussent plus, sim/contacts.js)
      }
      return;
    }
    if (N.dessin && !(N.duo && j.g?.type !== 'fete')) { if (j.g && j.g.t >= N.dessin.fini) tenir(m, F); return; }
    aller(j, it, F.fx, F.fz, FETE.v); it.regard = devant(F, N);
    if (F.tE > 1.6 || (F.tE > 0.6 && s < 0.4)) tenir(m, F);
    return;
  }
  if (!j.g) { it.regard = devant(F, N); humeur(m, j, N.pose ?? F.nom, F.cote); }
  // (24/12) debout, deux des siens dans ses bras : ils sautent tous ensemble (rendu/saut-ensemble.js)
  if (F.saute == null && !N.aGenoux && !N.avec && !F.duo && F.tE > (N.saute ?? 0.35)) { let n = 0; for (const C of F.copains ?? []) if (C.la) n++; if (n > 1 || (n && F.tE > 1.1)) F.saute = F.t + 0.1; }
}

/**
 * (29/12, « refais une passe sur les animations globales. Pour qu'elles soient beaucoup plus humaines ») Venir jusqu'à quelqu'un. `aller`
 * freine à 5 m/s² jusqu'au dernier centimètre : le copain arrivait contre le buteur en plein freinage, le bassin bas, les pieds loin devant
 * lui, et ses jambes passaient dans les siennes. Un homme qui vient en prendre un autre dans ses bras ralentit de loin (loin, m/s²), finit au
 * pas (pas, m/s), pose ses deux ou trois derniers pas tout doucement (pres, m/s²) et arrive contre lui presque arrêté (entre, m/s, à `avant`
 * mètres du point visé). S'il doit en faire le tour, il ne court pas plus vite que ce que son virage lui permet (tour, m/s² de côté).
 *   marge (s) : il vise d'arriver ce temps-là avant l'instant prévu ; hate : la part de sa force qu'il y met (corps.js, it.hate) ;
 *   face (m, rad) : à cette distance du buteur il se tourne vers lui, à cet angle près ; vire (m/s, m/s) : en dessous de la première vitesse
 *   il tourne comme il veut, et son virage ne le ralentit jamais sous la seconde.
 *   (29/12, le soir) court (m) : plus loin que cela du buteur, il court de toute sa force d'homme, sans rien de calme : à la force de celui que
 *   rien ne presse, les trois arrivaient 0,4 s plus tard qu'avant et un sur sept n'arrivait pas avant la fin (12 buts posés à la main, les
 *   mêmes dans les deux versions) ; rond (rad, m/s²) : tant qu'il lui reste plus que cet angle à tourner autour du groupe, il en fait le tour
 *   en courant, de face, à tant de m/s² de côté (il le faisait en pas chassés, tourné vers le buteur, à 1,6 m/s) ; va (m/s, m/s) : ce qu'on
 *   compte pour sa course et pour son tour quand on partage les places (attendre).
 */
const VENIR = { entre: 0.5, pas: 1.6, pres: 1.6, loin: 3.2, tour: 2.6, marge: 0.45, hate: 0.75, face: [1.3, 0.12], vire: [0.8, 0.9], court: 2.6, rond: [0.9, 3.8], va: [4.6, 1.9] };
/**
 * (29/12) L'allure (m/s) à laquelle il peut encore tourner jusqu'à (cx, cz) : celle du cercle qui part de sa course et passe par ce point,
 * pris à VENIR.tour m/s² de côté. Lancé à 3 m/s à côté du buteur, il visait sa place d'un coup, à un mètre de lui : il la dépassait, faisait
 * le tour par derrière à 4,4 m/s² et revenait en crabe. (vire : en dessous de cette vitesse il tourne comme il veut ; jamais moins que cela.)
 */
function virer(j, cx, cz) {
  const V = VENIR, s = hypot(j.v.x, j.v.z), dx = cx - j.p.x, dz = cz - j.p.z, d = hypot(dx, dz); if (s < V.vire[0] || d < 0.05) return 99;
  const c = (j.v.x * dx + j.v.z * dz) / (s * d), sn = c <= 0 ? 1 : Math.abs(j.v.x * dz - j.v.z * dx) / (s * d);
  return sn < 0.05 ? 99 : Math.max(V.vire[1], Math.sqrt((V.tour * d) / (2 * sn)));
}
function venir(j, it, cx, cz, vmax, avant = 0.2, arret = 0.25) {
  const V = VENIR, dx = cx - j.p.x, dz = cz - j.p.z, d = hypot(dx, dz), r = Math.max(0, d - avant), D = (V.pas * V.pas - V.entre * V.entre) / (2 * V.pres);
  if (d < arret) { it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; return; }
  const v = Math.min(vmax, r < D ? Math.sqrt(V.entre * V.entre + 2 * V.pres * r) : Math.sqrt(V.pas * V.pas + 2 * V.loin * (r - D)), virer(j, cx, cz));
  it.dx = dx / d; it.dz = dz / d;
  if (v <= CORPS.vTrot) { it.allure = v / CORPS.vTrot; it.sprint = 0; } else { it.allure = 1; it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1); }
}

/**
 * (29/12) Se ranger derrière lui pour la photo. S'il peut aller tout droit à sa place sans frôler personne (large, m : ni le buteur, ni la
 * place d'un autre ; devant : ni passer entre la caméra et lui), il y va (venir). Sinon il fait d'abord le tour du groupe, par derrière, à
 * r mètres de son milieu (recul m derrière le buteur), à l'allure que ce virage permet (cote, m/s² ; il ralentit avant d'y être), jusqu'à
 * voir sa place libre devant lui. Avant, il allait droit dessus et contournait un par un ceux qu'il trouvait sur son chemin : venu du mauvais
 * côté, il tournait sur lui-même deux secondes, ou n'arrivait jamais.
 */
const RANG = { r: 1.5, recul: 0.3, pas: 0.55, cote: 3.6, large: 0.58, tient: 0.46, fin: 0.5, devant: [0.9, 1] };
/** La distance (m) du point (qx, qz) au segment qui va de (ax, az) à (bx, bz). */
function auSegment(qx, qz, ax, az, bx, bz) {
  const ux = bx - ax, uz = bz - az, L = ux * ux + uz * uz, t = L > 1e-9 ? clamp(((qx - ax) * ux + (qz - az) * uz) / L, 0, 1) : 0;
  return hypot(ax + ux * t - qx, az + uz * t - qz);
}
/** Sa place S est-elle libre devant lui ? (Le dernier demi-mètre ne compte pas : là, il est dans le rang, au coude à coude.) */
function voitSaPlace(F, o, S) {
  const K = RANG, dx = S.x - o.p.x, dz = S.z - o.p.z, d = hypot(dx, dz); if (d < K.fin + 0.1) return true;
  const bx = S.x - (dx / d) * K.fin, bz = S.z - (dz / d) * K.fin, e = S.droit ? K.large - K.tient : 0; // (parti, il ne change pas d'avis pour dix centimètres)
  if (auSegment(F.fx + sin(F.hf) * K.devant[0], F.fz + cos(F.hf) * K.devant[0], o.p.x, o.p.z, bx, bz) < K.devant[1] - e) return false;
  if (auSegment(F.fx, F.fz, o.p.x, o.p.z, bx, bz) < K.large - e) return false;
  for (const C of F.copains) if (C.suit && C.suit !== S && auSegment(C.suit.x, C.suit.z, o.p.x, o.p.z, bx, bz) < K.large - e) return false;
  return true;
}
function seRanger(F, o, it, S, vite) {
  if ((S.droit = voitSaPlace(F, o, S))) { venir(o, it, S.x, S.z, vite, 0.3, 0.03); return; }
  const K = RANG, gx = F.fx - sin(F.hf) * K.recul, gz = F.fz - cos(F.hf) * K.recul, ang = (x, z) => enrouler(atan2(x - gx, z - gz) - F.hf);
  const a = ang(o.p.x, o.p.z), tour = tourner(a, ang(S.x, S.z)), rho = hypot(o.p.x - gx, o.p.z - gz);
  // (de loin, il vise le point où sa course touche le cercle ; dessus, un peu plus loin sur le cercle)
  const g = Math.sign(tour) || 1, va = Math.min(Math.abs(tour), Math.max(K.pas, rho > K.r ? acos(K.r / rho) : 0)), q = F.hf + a + g * va;
  const x = clamp(gx + K.r * sin(q), -BX + 0.45, BX - 0.45), z = clamp(gz + K.r * cos(q), -BZ + 0.45, BZ - 0.45);
  venir(o, it, x, z, Math.min(vite, Math.sqrt(K.cote * K.r + 2 * VENIR.loin * Math.max(0, rho - K.r - 0.3))), -(K.r * (Math.abs(tour) - va) + K.r - hypot(S.x - gx, S.z - gz)), 0);
}

/** Un partenaire qui finit comme lui, à sa place S (24/12) : il court vers elle et s'élance quand sa fin de course l'y amène ; ou il y vient à pied. */
function pasSuivre(m, F, o, C) {
  const it = o.int, S = C.suit, A = FINS[F.nom].avec, B = m.joueurs[F.j];
  if (o.g?.type === 'fete') { C.la = o.g.t >= (SUITES[o.g.donnees.fete] ?? FINS[o.g.donnees.fete]).dessin.fini; return; }
  if (o.mode !== 'loco' && o.mode !== 'frein') return;
  const dx = S.x - o.p.x, dz = S.z - o.p.z, d = hypot(dx, dz), s = hypot(o.v.x, o.v.z), h = s > 0.5 ? atan2(o.v.x, o.v.z) : o.cap;
  if (A.debout) {
    // (il vient à pied, se tourne comme lui et fait le même geste, au même instant : son humeur a commencé quand la sienne a commencé)
    const vite = clamp(d / Math.max(0.3, F.tFin + 0.25 - F.t), 2.4, 6.6);
    if (A.caps) parDerriere(F.fx, F.fz, F.cam, o.p.x, o.p.z, S.x, S.z); // (le cireur : il fait le tour par derrière)
    // (29/12) pour la photo et le berceau, il vient se ranger au pas d'un homme (venir), et fait le tour de ceux qui y sont déjà : lancé à
    // 3 m/s, il entrait dans le buteur à genoux et le poussait de quinze centimètres. Le cireur, lui, a son genou à poser au centimètre
    if (A.caps) { if (!PAR.tout) aller(o, it, PAR.x, PAR.z, vite, 30); else aller(o, it, S.x, S.z, vite); }
    else {
      it.souple = it.calme = true; it.hate = VENIR.hate;
      if (A.gestes) seRanger(F, o, it, S, vite); else venir(o, it, S.x, S.z, vite, 0.2, 0.25);
      if (d < 0.9) it.tourne = S.h; // (ses derniers pas le rangent : il se tourne déjà comme les autres, il n'attend pas d'être arrivé)
    }
    if (d > 1.6 && !A.gestes) contourner(m, o, it);
    const vu = d < 1.6; it.regard = vu ? { x: S.x + sin(S.h) * 5, z: S.z + cos(S.h) * 5 } : B.p;
    if (!C.la && d < 0.42 && s < 0.9 && Math.abs(enrouler(o.cap - S.h)) < 0.5) C.la = true;
    if (A.gestes) {
      // (25/12, la photo) chacun à sa place, au coude à coude : celui du milieu prend les deux autres par le cou, eux lui passent un bras dans le dos
      o.serre = d < 1.2 ? FETE.serre : null;
      // (aller s'arrête à vingt centimètres : les derniers pas, tout petits, le mènent pile à sa place ; un pas de plus, et ils se touchent)
      // (29/12 : un autre l'en empêche ; au bout d'une seconde sans gagner un centimètre, il reste où il est, il ne piétine pas contre lui)
      if (d < 0.8) {
        if (C.pres == null || d < C.pres - 0.01) { C.pres = d; C.gagne = F.t; }
        const v = d > 0.04 && F.t - C.gagne < 1 ? clamp((A.caps ? 3.6 : 2.2) * d, 0.22, A.caps ? 1.7 : 1.1) : 0; it.dx = v ? dx / d : 0; it.dz = v ? dz / d : 0; it.allure = v / CORPS.vTrot; it.sprint = 0; it.v = v;
      }
      if (A.caps) {
        // (25/12, le cireur) le premier met son genou à terre dès que l'autre est arrêté, tourné vers lui ; les deux autres sont pour lui
        if (S.q) humeur(m, o, C.la ? A.gestes[S.q] : d < 0.9 ? 'acclame' : 'cJoie', S.cote || 1, C.la ? F.j : null);
        else if (F.arrete && F.etape === 2 && d < 0.13 && s < 0.65 && o.mode === 'loco') surPlace(o, F, A.gestes[0], SUITES[A.gestes[0]], enrouler(S.h - o.cap), sin(F.cam - S.h) >= 0 ? 1 : -1, C.geste, F.j, S);
        else humeur(m, o, d < 0.9 ? 'approche' : 'cJoie', S.cote || 1);
        return;
      }
      if (C.la && !S.q) F.milieu = o.i;
      if (C.la && (!S.q || F.milieu != null)) humeur(m, o, A.gestes[S.q], S.cote || 1, S.q ? F.milieu : null); else humeur(m, o, d < 0.9 ? 'acclame' : 'cJoie', S.cote || 1);
      return;
    }
    if (C.la) { if (o.humeur?.nom !== F.nom) o.humeur = { nom: F.nom, t0: B.humeur?.t0 ?? m.t, c: B.humeur?.c ?? F.cote, i: null }; } else humeur(m, o, 'cJoie', C.geste < 0.5 ? 1 : -1);
    return;
  }
  humeur(m, o, 'cJoie', C.geste < 0.5 ? 1 : -1);
  const g = phasePied(o.phase, 0), r = phasePied(o.phase, 1), poseG = g < S.ph[0] - 0.5, poseD = r < S.ph[1] - 0.5; S.ph[0] = g; S.ph[1] = r;
  const part = (nom, N, reste, a, c) => { lancerGeste(o, 'fete', { type: 'fete', fin: 1e9, donnees: { fete: nom, plan: tracer(N, s, reste, a * c), c, h0: h, dcap: enrouler(o.cap - h), v0: s, cam: enrouler(F.cam - h), variante: C.geste, tF: F.t, F: { phase: [[0, 0.1], [1, 0.1]] } } }); o.humeur = null; };
  if (S.assis) {
    // (il vient à pied, se tourne comme les autres, et s'assoit : ses pieds sont devant sa place)
    // (24/12 : il longe la file de son côté, à un pas d'elle, puis entre à sa place par le côté : il n'enjambe personne. Encore devant le premier,
    // il passe au large de ses pieds, du côté que la caméra ne voit pas)
    const N = SUITES[A.assis], sn = sin(S.h), cs = cos(S.h), qx = o.p.x - F.fx, qz = o.p.z - F.fz, long = qx * sn + qz * cs, lat = qx * cs - qz * sn;
    const x = S.x + sn * N.devant, z = S.z + cs * N.devant, l0 = (x - F.fx) * sn + (z - F.fz) * cs, e = hypot(x - o.p.x, z - o.p.z), v = clamp(e / Math.max(0.3, F.tFin + 0.3 - F.t), 2.6, 6.4);
    const vue = Math.sign((F.cx - F.fx) * cs - (F.cz - F.fz) * sn) || 1; S.k ??= Math.abs(lat) > 0.4 && !(long > 0.25 && lat * vue > 0) ? Math.sign(lat) : -vue;
    if (long > 0.25 && lat * S.k < 1) { const a = Math.max(long, 1.7), b = 1.4 * S.k; aller(o, it, F.fx + sn * a + cs * b, F.fz + cs * a - sn * b, v); it.regard = B.p; return; }
    if (Math.abs(long - l0) > 0.45 || Math.abs(lat) > 1.9) { const b = 1.3 * S.k; aller(o, it, F.fx + sn * l0 + cs * b, F.fz + cs * l0 - sn * b, v); if (Math.abs(lat) > 2.4) contourner(m, o, it); it.regard = B.p; return; }
    aller(o, it, x, z, 2.6);
    it.regard = e < 2.2 ? { x: x + sin(S.h) * 5, z: z + cos(S.h) * 5 } : B.p;
    if (e < 0.36 && s < 0.5 && Math.abs(enrouler(o.cap - S.h)) < 0.35) surPlace(o, F, A.assis, N, enrouler(S.h - o.cap), 1, C.geste);
    return;
  }
  const N = FINS[F.nom], loin = N.loin * (s / FETE.v), droit = enrouler(atan2(S.ux, S.uz) - h);
  if (!S.ux || (d > loin * 1.06 && d > 1)) { S.ux = dx / (d || 1); S.uz = dz / (d || 1); }
  it.dx = S.ux; it.dz = S.uz; it.allure = 1; it.sprint = 0.75; it.regard = B.p;
  const reste = dx * S.ux + dz * S.uz;
  if ((poseG || poseD) && s > 3.9 && reste <= loin * 1.16 && reste > loin * 0.6 && Math.abs(droit) < 0.35) { const T = A.tour * DEG; part(F.nom, N, reste, clamp(enrouler(S.h - h), -T, T), poseG ? 1 : -1); }
  else if (reste < loin * 0.55 || (F.etape === 3 && F.tE > 1.2)) { C.suit = null; C.a = 2.95 * (C.ou >= 0 ? 1 : -1); C.r = 0.44 + (N.aGenoux ? A_GENOUX.dos : 0.6); C.arrive = F.t + 0.6; } // (raté : il vient à lui)
}

/**
 * Un partenaire qui le rejoint. Pendant la course il le suit, derrière lui (jamais devant la caméra) ; un partenaire qu'il va croiser lui
 * laisse le passage, les bras levés ; quand il s'arrête, chacun vient prendre sa place autour de lui, par derrière.
 */
function pasCopain(m, F, o, C) {
  if (C.duo && surSonDos(F)) {
    // (25/12) il lui saute sur le dos (fete-duo.js) ; s'il n'y arrive pas, il vient le secouer par les épaules
    const q = pasSaute(m, F, o, C, humeur);
    if (q === 'part') { F.etape = 2; F.tE = 0; F.tFin = F.t + FINS[F.nom].dessin.fini; if (!F.passe) m.phaseT = FETE.max; }
    else if (q) { C.duo = false; F.duo = null; F.nom = 'ouverts'; C.a = 2.95 * (Math.sign(sin(atan2(o.p.x - F.fx, o.p.z - F.fz) - F.face)) || 1); C.r = 0.46; C.arrive = F.t + 0.3; }
    return;
  }
  if (C.duo) { pasAttend(m, F, o, C, humeur); return; }
  const it = o.int, B = m.joueurs[F.j], g = C.a >= 0 ? 1 : -1;
  it.regard = B.p;
  // (29/12) mené par l'ordinateur comme en match : il se lance, il tourne et il freine à la force d'un homme qui court fêter un but, pas d'un
  // défenseur qui presse (corps.js, APPUI.calme ; avant, trois fois plus fort). Ceux qui finissent comme lui (à genoux, la barque, la photo)
  // règlent leurs pas sur les siens : eux restent au centimètre
  // (29/12, le soir : calme de près seulement, VENIR.court ; de loin il court vers lui de toute sa force d'homme, corps.js, APPUI.seul)
  it.souple = !(FINS[F.nom].avec && (C.suit || F.etape < 2)); it.hate = VENIR.hate;
  // (celui qui a sa place dans le rang de la photo reste calme : il se range au pas, seRanger)
  it.calme = it.souple && (!!C.suit || hypot(o.p.x - (F.etape <= 2 ? F.fx : B.p.x), o.p.z - (F.etape <= 2 ? F.fz : B.p.z)) < VENIR.court);
  // (24/12) il s'est élancé, il glisse ou fait la roue : personne n'entre sur sa route avant qu'il ait fini (un partenaire pressé le poussait de
  // côté, et le serrait dans ses bras la tête en bas). Ceux qui plongent avec lui ont chacun leur couloir
  const lance = F.etape === 2 && FINS[F.nom].dessin && B.g?.type === 'fete' && B.g.t < FINS[F.nom].dessin.fini - 0.22 && !(C.suit && !C.suit.assis);
  if (lance && (o.mode === 'loco' || o.mode === 'frein')) {
    const ux = sin(B.g.donnees.h0), uz = cos(B.g.donnees.h0), rx = o.p.x - B.p.x, rz = o.p.z - B.p.z, long = rx * ux + rz * uz, lat = rx * uz - rz * ux, L = (F.fx - B.p.x) * ux + (F.fz - B.p.z) * uz;
    // (devant lui, plus au large : debout près de l'objectif, qui est bas, on ne voyait de lui qu'un corps sans tête)
    const large = long > (FINS[F.nom].bas ? -1.7 : 0.4) ? 2.5 : 1.4;
    if (long > (FINS[F.nom].bas ? -1.7 : -0.9) && long < L + (large > 2 ? 3 : 0.9) && Math.abs(lat) < large) { const k = Math.abs(lat) > 0.8 ? Math.sign(lat) : -Math.sign((F.cx - F.fx) * uz - (F.cz - F.fz) * ux) || g; it.dx = uz * k; it.dz = -ux * k; it.allure = Math.abs(lat) < large - 0.25 ? (large > 2 ? 0.95 : 0.7) : 0; humeur(m, o, 'acclame', C.geste < 0.5 ? 1 : -1); return; }
  }
  if (C.suit && F.etape >= 2) { pasSuivre(m, F, o, C); return; }
  if (o.mode !== 'loco' && o.mode !== 'frein') return;
  // (il a compris lui aussi : les bras se lèvent, puis il court)
  if (F.t < C.depart) { humeur(m, o, 'acclame', C.geste < 0.5 ? 1 : -1, null, 0.1 * C.geste); return; }
  const rx = o.p.x - B.p.x, rz = o.p.z - B.p.z, dB = hypot(rx, rz), N = FINS[F.nom], avant = F.etape < 2;
  let ux = F.fx - B.p.x, uz = F.fz - B.p.z; const L = hypot(ux, uz) || 1; ux /= L; uz /= L;
  if (avant) {
    // (24/12 : avant, qui n'était pas derrière lui l'attendait sur place ; ils arrivaient deux secondes après la fin de sa course. On sait
    // déjà où il va : chacun y court tout de suite, de son côté)
    const long = rx * ux + rz * uz, lat = rx * uz - rz * ux, cote = Math.abs(lat) > 0.3 ? Math.sign(lat) : g; // (lat > 0 : à sa gauche)
    if (long > -0.9 && long < L + 0.4 && Math.abs(lat) < 1.35) { it.dx = uz * cote; it.dz = -ux * cote; it.allure = 0.7; humeur(m, o, 'acclame', C.geste < 0.5 ? 1 : -1); return; }
    const reste = L - long;
    if (N.avec && reste > N.loin * 0.95) {
      // (ils finiront comme lui : ils courent avec lui, chacun dans son couloir, un peu derrière)
      const l = cote * (N.avec.assis ? 1 : 0.86) * (Math.abs(lat) > 3.4 && C.rang > 1 ? 2 : 1), vise = Math.max(N.loin * 0.9, reste - 3.6), x = F.fx - ux * vise + uz * l, z = F.fz - uz * vise - ux * l;
      const dx = x - o.p.x, dz = z - o.p.z, d = hypot(dx, dz) || 1, v = clamp(hypot(B.v.x, B.v.z) + 1.5 * (reste - (L + 0.8 + 0.5 * C.rang)), 1.2, 7.3);
      it.dx = dx / d; it.dz = dz / d; it.allure = clamp(v / CORPS.vCourse, 0, 1); it.sprint = clamp((v - CORPS.vCourse) / (CORPS.vSprint - CORPS.vCourse), 0, 1);
      if (dB > 1.6) contourner(m, o, it); it.regard = B.p; humeur(m, o, 'cJoie', g);
      return;
    }
    if (long <= -0.9) {
      const q = 1.7 + 0.55 * C.rang, x = B.p.x - ux * q + uz * cote * 0.75, z = B.p.z - uz * q - ux * cote * 0.75, d = hypot(x - o.p.x, z - o.p.z);
      aller(o, it, x, z, clamp(3.4 + 1.6 * d, 2.5, 7.2)); if (dB > 1.6) contourner(m, o, it); it.regard = B.p;
      humeur(m, o, 'cJoie', g);
      return;
    }
  }
  // sa place, comptée de là où il finit ; s'il arrive de devant, il en fait le tour
  const ex = F.etape <= 2 ? F.fx : B.p.x, ez = F.etape <= 2 ? F.fz : B.p.z, vx = o.p.x - ex, vz = o.p.z - ez, dE = hypot(vx, vz), a = enrouler(atan2(vx, vz) - F.face), tot = !avant && F.t < C.arrive - 0.55 && !C.la;
  let q = F.face + C.a, r = avant ? 1.9 : tot ? 1.35 : C.r; // (tant que l'autre court, ou nous montre quelque chose, il lui laisse la place ; 29/12 : puis il vise sa place même, et non plus un point dans le buteur : il n'arrive plus en le bousculant)
  const manque = tourner(a, C.a);
  if (dE > 0.5 && Math.abs(manque) > 0.7) { q = F.face + a + clamp(manque, -0.75, 0.75); r = clamp(dE, 1.05, 1.6); }
  let x = ex + sin(q) * r, z = ez + cos(q) * r;
  // (il vient de devant : il s'écarte d'abord de ce que voit la caméra, il ne passe pas entre elle et lui)
  const long = dE * cos(a), lat = dE * sin(a);
  if (!N.dos && long > 0.7 && Math.abs(lat) < 1.8) { const h = Math.abs(lat) > 0.25 ? Math.sign(lat) : g, l = Math.max(0.2, long - 1); x = ex + sin(F.cam) * l + cos(F.cam) * h * 2.15; z = ez + cos(F.cam) * l - sin(F.cam) * h * 2.15; }
  // (jamais sur sa route : à un mètre et demi d'elle, de son côté)
  if ((avant || lance) && ecart(B.p.x, B.p.z, F.fx, F.fz, x, z) < 1.4) { const a0 = (x - B.p.x) * ux + (z - B.p.z) * uz, l = (o.p.x - B.p.x) * uz - (o.p.z - B.p.z) * ux >= 0 ? 1.5 : -1.5; x = B.p.x + ux * a0 + uz * l; z = B.p.z + uz * a0 - ux * l; }
  const d = hypot(x - o.p.x, z - o.p.z);
  o.serre = dE < 1.7 ? (C.la ? FETE.serre : FETE.arrive) : null;
  // (arrêté contre lui sans pouvoir faire le tour, un autre y est déjà : il reste de ce côté-là)
  if (C.la) { if (dE > C.r + 0.45) { C.la = false; C.pres = null; } }
  else if (F.etape >= 2 && dE < C.r + 0.16 && Math.abs(manque) < 0.5) C.la = true;
  else if (F.etape >= 2 && dE < C.r + 0.2 && Math.abs(a) > 1.05 && F.t > C.arrive && hypot(o.v.x, o.v.z) < 0.6) { C.la = true; C.a = a; }
  // (il regarde un peu vers nous, par-dessus son épaule ; à deux bras, il se tourne davantage vers lui)
  // (25/12 : autour de celui qui a sauté sur son dos : une main sur ses reins à lui, là-haut ; l'autre copain applaudit tout contre eux)
  const dessus = surSonDos(F) && F.duo ? F.duo.i : F.j;
  const fait = dessus !== F.j ? (C.rang % 2 ? 'accolade' : 'applaudit') : Math.abs(C.a) > 2.4 ? 'accoladeDos' : F.duo ? 'tape' : C.geste < 0.5 ? 'embrasse' : C.geste < 0.78 ? 'accolade' : 'tape', vers = fait === 'embrasse' ? 0.16 : 0.35;
  const reg = { x: B.p.x + sin(F.face) * vers, z: B.p.z + cos(F.face) * vers };
  if (!C.la) {
    // (29/12) il vient comme un homme (venir) : parti un peu plus vite, puisqu'il finit au pas ; et s'il doit tourner autour de lui, à l'allure
    // de son virage, qu'il prend d'avance
    // (le soir : un long tour à faire, VENIR.rond : il le court de face, plus vite, et ne redevient calme que pour ses derniers pas)
    // (pas ceux qui vont se ranger pour la photo, tant qu'il court encore : leur place d'alors n'est pas la bonne, et lancés ils devaient piler)
    const rond = Math.abs(manque) > VENIR.rond[0] && !(avant && N.avec); if (rond) it.calme = false;
    const tour = Math.abs(manque) > 0.4 || (!N.dos && long > 0.7 && Math.abs(lat) < 1.8) ? Math.sqrt((rond ? VENIR.rond[1] : VENIR.tour) * Math.max(1.05, Math.min(dE, 1.6)) + 2 * VENIR.loin * Math.max(0, dE - 1.6)) : 99;
    // (et celle du virage qui l'attend après son détour : sa place, à côté du buteur)
    const apres = avant || rond ? 99 : virer(o, ex + sin(F.face + C.a) * C.r, ez + cos(F.face + C.a) * C.r);
    // (son tour : le point visé n'est qu'un passage, un quart de tour devant lui ; il n'y freine pas)
    if (rond && d > 0.3) { const v = Math.min(tour, CORPS.vTrot); it.dx = (x - o.p.x) / d; it.dz = (z - o.p.z) / d; it.allure = v / CORPS.vTrot; it.sprint = 0; }
    else venir(o, it, x, z, Math.min(tour, apres, clamp(d / Math.max(0.28, (avant ? F.tFin - 0.25 : C.arrive) - VENIR.marge - F.t), 2.4, 7)), avant || tot ? 0.2 : 0.16, avant || tot ? 0.25 : 0.03);
    if (dE > 2.4) contourner(m, o, it);
    // (29/12) ses derniers pas : il se tourne vers lui (corps.js, tourAuJeu). Venu de biais, il freinait de côté, et son pied d'appui se plantait
    // à quarante centimètres de lui, sur le pied du buteur : une jambe en travers de la sienne jusqu'au deuxième saut
    if (!avant && !tot && dE < VENIR.face[0] && Math.abs(manque) <= 0.7) it.enFace = VENIR.face[1];
    it.regard = reg; humeur(m, o, (avant || tot) && d < 0.7 ? 'acclame' : dE > 2 || avant || tot ? 'cJoie' : 'approche', g);
    return;
  }
  // il y est : dans ses bras, la main sur son épaule ou sur sa tête
  // (25/12) … et il se resserre, à petits pas, de là où il s'est arrêté jusqu'à sa place : chacun a la sienne, leurs bras et leurs jambes ne se traversent plus
  // (un autre l'en empêche : au bout d'une seconde sans gagner un centimètre, il reste où il est)
  const sx = ex + sin(F.face + C.a) * C.r - o.p.x, sz = ez + cos(F.face + C.a) * C.r - o.p.z, ds = hypot(sx, sz);
  if (C.pres == null || ds < C.pres - 0.01) { C.pres = ds; C.gagne = F.t; }
  if (ds > 0.04 && F.t - C.gagne < 1) { it.dx = sx / ds; it.dz = sz / ds; it.allure = 0.2; it.v = clamp(2.6 * ds, 0.14, 0.8); }
  it.regard = reg; it.enFace = VENIR.face[1];
  humeur(m, o, fait, g, dessus);
}

/**
 * (25/12) Les siens l'ont vue entrer en même temps que lui : les bras se lèvent tout de suite, chacun sur sa lancée (lancee.js). S'il est au sol
 * ou finit son geste, ils accourent.
 */
function pasCompris(m, F, o) {
  const it = o.int, B = m.joueurs[F.j].p, dx = o.p.x - B.x, dz = o.p.z - B.z, d = hypot(dx, dz) || 1;
  it.regard = B;
  if (o.mode !== 'loco' && o.mode !== 'frein') return;
  if (F.t > 0.04 + 0.045 * (o.i % 4)) humeur(m, o, 'acclame', o.i % 2 ? 1 : -1);
  it.souple = it.calme = true; it.hate = VENIR.hate; // (29/12)
  if (F.t > 0.5 && d > 2.7) { aller(o, it, B.x + (dx / d) * 2.4, B.z + (dz / d) * 2.4, 4.6); contourner(m, o, it); }
}

/** Un partenaire de trop (un effectif réduit, une fête sur place) : il fête de loin. */
function pasLoin(m, F, o) {
  o.int.regard = m.joueurs[F.j].p;
  if (o.mode !== 'loco' && o.mode !== 'frein') return;
  if (F.t >= 0.35) humeur(m, o, F.t < 3.2 ? 'acclame' : 'applaudit', o.i % 2 ? 1 : -1, null, 0.15);
}

/**
 * (25/12, un match entier au pouce, à côté de FC Mobile) Celui qui vient d'encaisser laisse la place : un but sur quatre, il restait dans les jambes du
 * buteur, ou collé derrière lui dans l'image, et ses bras levés lui faisaient des cornes. Il s'écarte de sa course, de l'endroit où il fête, et de ce
 * qu'on voit juste derrière lui (m de part et d'autre : course, autour, et derriere, à la distance du buteur ; fond : sur quelle profondeur) ; plus il y
 * est, plus vite.
 */
const PLACE = { voit: 0.22, course: 1.7, autour: 2.6, derriere: 0.62, fond: 6, bord: 0.6, de: 0.2, parM: 0.35, max: 0.58 };
/** Sur son intention, déjà choisie : il ne s'approche pas à moins de r m du segment de a à b (rb m, en b) ; s'il y est, il en sort. Vrai s'il a fallu la changer. */
function laisserPlace(o, it, ax, az, bx, bz, r, rb = r) {
  const dx = bx - ax, dz = bz - az, u = clamp(((o.p.x - ax) * dx + (o.p.z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  let nx = o.p.x - ax - u * dx, nz = o.p.z - az - u * dz; const d = hypot(nx, nz), bord = d - r - (rb - r) * u;
  if (bord > PLACE.bord) return false;
  if (d > 0.05) { nx /= d; nz /= d; } else { const l = hypot(dx, dz) || 1; nx = dz / l; nz = -dx / l; }
  // (contre la barrière ou sa ligne de but, il la longe)
  if (Math.abs(o.p.x + nx) > BX - 0.5 && nx * o.p.x > 0) { nx = 0; nz = Math.abs(nz) > 0.1 ? Math.sign(nz) : -Math.sign(o.p.z) || 1; }
  if (Math.abs(o.p.z + nz) > LB - 0.2 && nz * o.p.z > 0) { nz = 0; nx = Math.abs(nx) > 0.1 ? Math.sign(nx) : -Math.sign(o.p.x) || 1; }
  const a = it.allure ?? 0, vx = (it.dx ?? 0) * a, vz = (it.dz ?? 0) * a, vers = vx * nx + vz * nz;
  const min = bord < 0 ? Math.min(PLACE.max, PLACE.de - PLACE.parM * bord) : -bord / PLACE.bord;
  if (vers >= min) return false;
  const wx = vx + (min - vers) * nx, wz = vz + (min - vers) * nz, l = hypot(wx, wz);
  it.sprint = 0; it.allure = Math.min(1, l); if (l > 1e-4) { it.dx = wx / l; it.dz = wz / l; }
  return true;
}
/** Un battu, une fois le buteur parti : tout ce qu'il lui laisse. Vrai s'il doit bouger pour ça. */
function sEcarter(m, F, o) {
  const it = o.int, B = m.joueurs[F.j].p, ux = F.fx - F.cx, uz = F.fz - F.cz, l = hypot(ux, uz) || 1;
  if (!it.dx && !it.dz) surSaLancee(m, o);
  const c = F.etape < 3 && laisserPlace(o, it, B.x, B.z, F.fx, F.fz, PLACE.course), f = laisserPlace(o, it, F.fx, F.fz, F.fx + (PLACE.fond * ux) / l, F.fz + (PLACE.fond * uz) / l, PLACE.derriere, PLACE.derriere * (1 + PLACE.fond / l));
  return laisserPlace(o, it, F.fx, F.fz, F.fx, F.fz, PLACE.autour) || c || f;
}

/** L'allure (m/s) au-dessous de laquelle un battu fait ce geste. */
const LENT = { tete: 4.2, hanches: 2.2, depit: 9, genouxMains: 0.6 };
/** Un battu : il encaisse, puis regagne son camp en marchant, loin de la fête. */
function pasBattu(m, F, o) {
  const it = o.int, U = o._fete, b = m.balle.p;
  it.regard = b;
  if (!U || (o.mode !== 'loco' && o.mode !== 'frein')) return;
  // (25/12 : sur sa lancée, il lève le pied ; les mains vont à sa tête, à ses hanches ou à ses genoux quand il est assez lent pour ça)
  const part = 0.5 + 1.3 * U.v, s = hypot(o.v.x, o.v.z), nom = U.u < 0.3 ? 'tete' : U.u < 0.62 || U.bouge ? 'hanches' : U.u < 0.82 ? 'depit' : 'genouxMains';
  if (o.humeur || s < LENT[nom]) humeur(m, o, nom, U.v < 0.5 ? 1 : -1, null, Math.max(0.04, 0.1 + 0.35 * U.v - F.t));
  const pres = F.etape >= 1 && hypot(o.p.x - F.fx, o.p.z - F.fz) < 3.4; // (les mains sur les genoux, il reste là, sauf si la fête vient chez lui)
  if (!(F.t < part || (s > 1.9 && F.t < part + 0.9) || (U.u >= 0.82 && !pres))) rentrer(F, o, U);
  if (F.etape < 1 || F.t < PLACE.voit + 0.1 * U.v || !sEcarter(m, F, o)) return;
  if (it.allure > 0.12) { U.bouge = true; devantLui(o, U); }
}
/** Les yeux par terre, devant ses pas. (à regarder la balle, il repartait à reculons) */
function devantLui(o, U) { const it = o.int, R = (U.reg ??= { x: 0, y: 0, z: 0 }); R.x = o.p.x + it.dx * 3.5; R.z = o.p.z + it.dz * 3.5; it.regard = R; U.part = true; }
/** Il regagne son camp en marchant. */
function rentrer(F, o, U) {
  const it = o.int;
  // (vers sa place du coup d'envoi ; il s'écarte de celui qui fête et de la caméra)
  const zp = sens(o.e) * -LB * 0.42, xp = clamp(o.p.x, -6, 6);
  let dx = xp - o.p.x, dz = zp - o.p.z; const L = hypot(dx, dz);
  if (F.etape >= 1) {
    const ux = F.fx - F.cx, uz = F.fz - F.cz, l = hypot(ux, uz) || 1, e = ecart(F.cx - ux / l, F.cz - uz / l, F.fx + (2 * ux) / l, F.fz + (2 * uz) / l, o.p.x, o.p.z);
    // (à la barque, la rangée est derrière lui : on s'en écarte aussi)
    const f = F.hf !== undefined && FINS[F.nom].avec?.assis ? ecart(F.fx, F.fz, F.fx - 3.2 * sin(F.hf), F.fz - 3.2 * cos(F.hf), o.p.x, o.p.z) : 9;
    if (f < 1.7) { const h = (o.p.x - F.fx) * cos(F.hf) - (o.p.z - F.fz) * sin(F.hf) >= 0 ? 3 : -3; dx = cos(F.hf) * h; dz = -sin(F.hf) * h; }
    else if (e < 2.4) { const c = ((o.p.x - F.cx) * uz - (o.p.z - F.cz) * ux) / l, g = c >= 0 ? 1 : -1; dx = (uz / l) * g * 3; dz = (-ux / l) * g * 3; }
  }
  const D = hypot(dx, dz);
  if (L > 0.6 || D > 2.9) {
    it.dx = dx / (D || 1); it.dz = dz / (D || 1); it.allure = 0.27; if (L < 0.9) it.allure *= L / 0.9;
    devantLui(o, U); // (il tourne le dos au but et s'en va)
  } else if (U.part) it.regard = U.reg;
}

/** Un pas de la fête : les intentions de chacun (monde.js, phase « but », juste avant les corps). */
export function pasFete(m) {
  const F = m.fete; if (!F) return;
  const j = m.joueurs[F.j];
  F.t += PAS; F.tE += PAS;
  pasButeur(m, F, j);
  for (const o of m.joueurs) {
    if (o === j || o.absent) continue;
    if (o.gardien) { o.int.regard = m.balle.p; continue; } // (ses réactions sont à lui : sim/gardien-*.js)
    if (o.check) continue; // (au sifflet final, ceux qui se retrouvent : sim/final.js)
    if (o.e !== j.e) { pasBattu(m, F, o); continue; }
    const C = F.copains?.find((q) => q.i === o.i);
    if (C) { pasCopain(m, F, o, C); if (F.etape && !o.g && !C.la && !C.duo && (F.etape < 3 || hypot(o.p.x - j.p.x, o.p.z - j.p.z) > 1.3) && !(FINS[F.nom].dos && F.t > C.arrive - 0.55)) horsChamp(F, j, o, o.int); } else if (F.etape) pasLoin(m, F, o); else pasCompris(m, F, o);
  }
  // (29/12) un partenaire est encore en route, à quelques pas : la fête l'attend (FETE.rab), qu'il ait son moment dans l'accolade. À la force
  // d'un homme, le dernier arrive une demi-seconde plus tard qu'avant : sans cela il arrivait pour le volet
  if (F.etape === 3 && !F.passe && m.phaseT < FETE.rab[0] && (F.rab ?? 0) < FETE.rab[1] && F.copains?.some((C) => !C.la && !C.duo && !C.suit && hypot(m.joueurs[C.i].p.x - j.p.x, m.joueurs[C.i].p.z - j.p.z) < 3.5)) { m.phaseT += PAS; F.rab = (F.rab ?? 0) + PAS; }
  if (F.passe || F.t > FETE.max - FETE.sort) m.phaseT = Math.min(m.phaseT, FETE.sort);
}

/** L'humain de l'équipe e veut passer la suite (sim/effectif.js, ordonner). */
export function passerFete(m, e) { const F = m.fete; if (F && F.t >= (e === F.e || !m.humains[F.e] ? FETE.passe : FETE.attend)) F.passe = true; }

/** La fête est finie : plus d'humeur, chacun reprend sa place. */
export function fermerFete(m) {
  m.fete = null;
  for (const j of m.joueurs) { j.humeur = null; j.serre = null; j._fete = null; j.tient = null; }
}
