// Les constantes de la simulation du jeu Bola (bola-app#23, « jeu plus réaliste »), toutes au même endroit, avec leur
// unité. Repère du jeu : x = largeur (±10 m aux panneaux), z = longueur (±15 m aux lignes de but, ±16 m aux panneaux
// du fond), y = haut ; mètres, secondes, kilogrammes. Les Noirs (équipe 0) attaquent vers -z.
//
// C'est le seul fichier à régler : la sensation (inertie, virages, rebonds, force des frappes) se change ici, et le
// banc (tools/jeu-banc.ts) dit tout de suite ce que le réglage casse. Valeurs tirées de la conception (§2.1, §4.1).

import { LIEUX } from './lieux.js';

/** Pas de la simulation (s) : fixe, la boucle d'affichage l'enchaîne avec un accumulateur. */
export const PAS = 1 / 120;
export const G = 9.81;

// ── le terrain (repris de plateau.js, DIM ; recopié ici pour que la simulation tourne sans three) ──
// (22/12, Bola : « le gameplay, il doit être unifié partout […] aussi dans les mini-jeux ») deux tailles pour un seul moteur :
// celle du match (la salle et le city de l'hippodrome) et celle de la rue (le un contre un du mode histoire : 18 m sur 9,2 m,
// deux petits buts sans gardien, des murs qui renvoient au ras du jeu, jamais de sortie). Tout ce qui se déduit du terrain
// (LB, BX, BUT_DL…) suit : ce sont des liaisons vives, reposées par poserTerrain. monde.js l'appelle à la création d'un monde
// puis à chaque pas : deux mondes de tailles différentes peuvent vivre dans la même page.
export const TERRAINS = {
  match: {
    L: 30, l: 18,          // aire de jeu
    TL: 32, Tl: 20,        // gazon jusqu'aux panneaux
    panneau: 0.95,         // hauteur des panneaux
    filet: 5.2,            // hauteur du filet au-dessus des panneaux
    but: [3, 2, 0.9],      // largeur, hauteur, profondeur du but
    surface: 6,            // rayon de la surface du gardien (l'arc peint)
  },
  rue: { L: 18, l: 9.2, TL: 19.8, Tl: 9.2, panneau: 1.6, filet: 3.4, but: [2.3, 1.5, 0.75], surface: 0 },
};
/**
 * (29/12, le futsal et la plage) Ce que le sol fait au ballon : la résistance au roulement, le rebond, le frottement d'un rebond.
 * L'herbe : les nombres de BALLON, plus bas, ceux d'avant. Le parquet : elle file un peu plus et rebondit moins (un ballon de futsal est
 * lourd). Le sable : elle meurt en rebondissant et roule moins loin. Des écarts qu'on sent sans rien réapprendre : le jeu est le même
 * partout. poserTerrain les met dans BALLON, où tout le monde les lit déjà (la touche de conduite, la passe, la vision).
 */
export const SURFACES = {
  herbe: { muRoule: 0.11, enBase: 0.70, enMin: 0.45, mu: 0.45 },
  parquet: { muRoule: 0.09, enBase: 0.62, enMin: 0.4, mu: 0.4 },
  sable: { muRoule: 0.135, enBase: 0.5, enMin: 0.24, mu: 0.6 },
};
/** Le terrain en cours (les cotes de TERRAINS, cle : 'match' ou 'rue', et surface : celle du sol). */
export const TERRAIN = { cle: '', sol: '', L: 0, l: 0, TL: 0, Tl: 0, panneau: 0, filet: 0, but: [0, 0, 0], surface: 0 };
export let LB, BX, BZ;                    // ligne de but (15 m) ; panneaux de côté (10 m) ; panneaux du fond (16 m)
export let LX, DEDANS;                    // ligne de touche (9 m) ; jusqu'où l'on garde sa balle, de côté : 40 cm avant la ligne, 60 avant un mur
export let BUT_DL, BUT_H, BUT_P;          // demi-largeur, hauteur et profondeur du but
// (bola-app#32, lot C) le cadre du filet, vu de côté (celui des tubes du plateau, plateau-code.js, mesuré sur le GLB) :
// le toit part de la barre (0 ; 2 m) et descend jusqu'au coin (0,54 m derrière la ligne ; 1,6 m), le fond descend de ce
// coin jusqu'au sol, à 0,9 m derrière la ligne
export let BUT_COIN;
export let HAUT_FILET;                    // 6,15 m
const suiveurs = [];
/** Ce qui se déduit du terrain hors d'ici : f est appelée tout de suite, puis à chaque changement de taille. */
export function suivreTerrain(f) { suiveurs.push(f); f(); }
/** Pose le terrain d'un lieu (lieux.js) : sa taille ('rue', ou celle du match pour tout autre nom) et son sol. Ne fait rien s'il y est déjà. */
export function poserTerrain(nom) {
  const cle = nom === 'rue' ? 'rue' : 'match', sol = LIEUX[nom]?.surface ?? 'herbe';
  if (TERRAIN.cle === cle && TERRAIN.sol === sol) return;
  Object.assign(TERRAIN, TERRAINS[cle], { cle, sol });
  Object.assign(BALLON, SURFACES[sol]);
  LB = TERRAIN.L / 2; BX = TERRAIN.Tl / 2; BZ = TERRAIN.TL / 2; LX = TERRAIN.l / 2; DEDANS = Math.min(LX - 0.4, BX - 0.6);
  BUT_DL = TERRAIN.but[0] / 2; BUT_H = TERRAIN.but[1]; BUT_P = TERRAIN.but[2];
  BUT_COIN = [BUT_P * 0.6, BUT_H * 0.8]; HAUT_FILET = TERRAIN.panneau + TERRAIN.filet;
  for (const f of suiveurs) f();
}
// (15/12, Sabri : le city de l'hippodrome de Marcq, « tu mets les barricades, c'est tout. Et la balle, elle sort ») le
// terrain en plein air : les mêmes lignes, des barrières basses à la place des panneaux et des filets (au même endroit,
// ±10 m et ±16 m, h m de haut) ; une balle qui passe au-dessus est dehors pour de bon, et roule dans l'herbe jusqu'à
// loin m derrière la barrière au plus (la haie, le talus). Monde créé avec terrain: 'hippodrome' (monde.js).
export const BARRIERE = { h: 1.0, loin: 12 }; // (29/12 : loin, ou celui du lieu, lieux.js : en salle, le pied des gradins)

// ── les corps ──
export const CORPS = {
  masse: 75, masseGardien: 82,      // kg
  rayon: 0.33,                      // m : le cylindre des épaules, pour les contacts corps à corps (0,30 laissait
                                    // les bras d'un clip entrer dans le dos de l'autre)
  rayonJambes: 0.22,                // m : les jambes, pour les tacles
  // (bola-app#32, lot A : « du peps, comme des sportifs de haut niveau » ; avant : trot 4,6, sprint 7,4, balle 6,6,
  // a0 6,5, frein 6, planté 8,5, aLat 7,5, lacet 9, cap 6, entrée du pivot 2,2 ; mesures avant / après :
  // tools/jeu-mesures.ts)
  vMarche: 1.8, vTrot: 5.0, vCourse: 6.2, vSprint: 7.8, // m/s
  vSprintBalle: 7.1,                // m/s : balle au pied, au plus
  vArriere: 3.4, vChasse: 3.6,      // m/s : course arrière, pas chassés (contenir)
  vProtege: 2.4, capBouclier: 7.5,  // m/s, rad/s : en protégeant la balle
  a0: 9,                            // m/s² : poussée d'accélération à l'arrêt, a(v) = a0 (1 − v / (1,08 v_cible))
  frein: 16, freinPlante: 16,       // m/s² : arrêt au relâché du stick (net), freinage sur appuis plantés (coupe, demi-tour)
  leve: 6.5,                        // (24/12) m/s² : il ralentit sans s'arrêter (corps.js, ralentir) : il lève le pied
  freinIA: 11,                      // (22/12) m/s² : celui d'un joueur que personne ne tient au stick, sans balle : il s'arrête en deux appuis, pas d'un coup
  capArret: 5.5,                    // (22/12) rad/s : il freine et regarde ailleurs : ses hanches s'ouvrent pendant qu'il freine
  freinGeste: 9,                    // m/s² : un geste sur place (passe, frappe, contrôle arrêtés) : l'ancien freinage planté
  aLat: 18,                         // m/s² : accélération latérale max ; rayon r(v) = v² / aLat
  lacetMax: 16,                     // rad/s : rotation de la course à l'arrêt ; ω = min(16, aLat / v)
  capMax: 12,                       // rad/s : rotation du buste (orientation), indépendante de la vitesse
  capPlace: 7,                      // rad/s : arrêté, sans balle, il se tourne vers le jeu (22/12 : 12 avant, un demi-tour en deux dixièmes)
  capGardien: 7,                    // (22/12) rad/s : celle du gardien, qui va de côté et en arrière sans se retourner
  // (23/12, « une grosse passe globale de naturalité, d'humain ») un corps a du poids : sans balle et sans stick, sa course s'incurve au
  // lieu de casser (lat : sa part d'aLat ; vif : celle de qui va à la balle), et il ne tourne jamais d'un coup : il se lance dans le virage
  // et il en sort (accCourse, accCap : rad/s² ; course, cap : rad/s au plus ; raide : 1/s, ce qu'il rattrape de son écart) ; doux : la part
  // de son accélération et de son freinage quand rien ne presse (sim/ia.js, POSTE)
  // (30/12, le soir) arrondi (1/s) : la même chose que raide, pour sa course, sans la balle, puis quand il va à la balle ; tant que l'écart tient dans
  // net[0] (rad). Au-delà, il tourne de plus en plus net, jusqu'à raide à net[1]. À 13 pour tout, un écart de cinq degrés lui faisait pousser de côté de
  // toutes ses forces : il zigzaguait vingt-deux fois par minute de course, en se penchant à gauche, à droite. En plein jeu seulement (it.arrondi, ia.js) :
  // sur une balle arrêtée ou dans une fête, il va à une place exacte
  souple: { lat: 0.67, vif: 0.85, course: 9, accCourse: 90, cap: 9, accCap: 90, raide: 13, arrondi: [4.5, 8], net: [0.2, 0.7], doux: 0.55 },
  // (26/12, « regarde un peu tout ce qui est fait pas naturel dans le jeu ») rien ne le presse (it.calme) : arrêté, à petits pas (moins de
  // part m/s voulus ; parti comme ça, jusqu'à reste) ou à reculons (it.recule), il se tient face au jeu, debout. La balle bouge, sa tête la
  // suit ; son corps ne tourne que si elle sort de son angle (sort, rad), jusqu'à la retrouver de trois quarts (rentre). Tant qu'elle y
  // est, il s'oriente à peine (glisse, rad/s : arrêté, en marche), vers elle, ou vers là où il marche : il se replace de biais, pas en
  // crabe. Si c'est derrière lui (derriere, rad : peut-être, à coup sûr), il recule. Il tourne sans se jeter (cap, rad/s ; accCap, rad/s²).
  // Lancé, sa course s'arrondit (lat : la part de celle de souple). Avant : son corps suivait la balle au degré près et se retournait à
  // chaque petit pas
  calme: { part: 1.7, reste: 2.6, sort: 0.9, rentre: 0.63, glisse: [0.3, 1.5], derriere: [1.9, 2.5], cap: 4, accCap: 25, lat: 0.45 },
  pivotAngle: (110 * Math.PI) / 180, pivotVitesse: 2.8, pivotEntree: 3.4,
  // (21/12) le demi-tour lancé : la capture jouée 1,9 fois (0,35 s) ; l'élan meurt jusqu'à pivotMort (part du clip), le corps
  // passe au-dessus de l'appui planté, puis repart dans la direction voulue, jusqu'à 3,8 m/s. Avant : arrêté net en 0,09 s,
  // immobile 0,09 s, puis relancé de 0 à 4,2 m/s en 0,12 s, les deux pieds en l'air
  pivotTaux: 1.9, pivotMort: 0.42, pivotSortie: 3.8,
  // (22/12) lancé à plus de v m/s, sans balle : le demi-tour en pleine course (capture « change_direction », volte_l et son
  // miroir) : il s'ouvre de côté, plante le pied loin devant, le bassin bas, la main au ras du sol, et repart. phase : celle de
  // son pied d'appel quand la capture commence (tol : à combien près) ; tient, mort : parts du clip où il court encore, où il
  // est arrêté
  volte: { v: 4.4, taux: 1.85, phase: 0.37, tol: 0.08, tient: 0.1, mort: 0.565, reprend: 0.58 },
  balleV: 0.90, balleLat: 0.85,     // pénalités balle au pied (vitesse max, accélération latérale)
  retourDes: 1.5,                   // 1/s : le déséquilibre revient vers 0
  impDes: 1.6,                      // m/s : impulsion (par unité de masse) d'un déséquilibre complet
  trebuche: 0.75, chute: 1.0,       // seuils de déséquilibre
  chocSeuil: 1.9, chocMax: 0.8,     // un choc de course : m/s reçus avant de déséquilibrer, et le plus qu'un seul choc donne (17/12)
  // (22/12) heurté à plus de seuil m/s : base + par × m/s reçus, max s au plus, où il pousse (a) et se tourne (cap, rad/s) moins
  heurt: { seuil: 1.5, base: 0.1, par: 0.05, max: 0.32, a: 0.35, cap: 4 },
  solChute: 0.6,                    // s au sol après une chute, avant le relevé (correctifs #32 : 0,9 ; relevé rapide)
  freinGlissade: 7.5,               // m/s² : le tacle glissé sur le gazon (bola-app#26 ; correctifs : 4,5 → 7,5, ~0,9 s et ~3 m au lieu de 1,3 s et 5,4 m)
  vGlissade: [3.2, 7.6],               // m/s : la vitesse de la glissade au départ (bornes ; bola-app#32, lot A2 : 1,2 + 0,95 × la course, 7 avant)
  restitution: 0.15, frottementCorps: 0.3,
  // (22/12) deux corps ne s'arrêtent pas net l'un contre l'autre : à g m de se toucher, ils ne s'approchent pas plus vite que
  // amorti × g m/s (les bras, le buste et un appui prennent le choc en un dixième de seconde) ; zone : d'où on le regarde (m)
  amorti: 14, amortiZone: 0.6,
  efface: { d: 0.5, prend: 0.03, revient: 0.4 }, // (24/12) celui qu'on vient d'éliminer s'efface : à tant d'axe en axe (l'épaule), il prend tant de la vitesse qui va sur lui à chaque pas, et reprend sa place en tant (contacts.js, cede)
  hanche: 0.957,                    // m : hanche du footballeur Ch38 (clips en hanches)
};

// ── le ballon ──
export const BALLON = {
  masse: 0.43, R: 0.11, section: 0.038,
  air: 1.20,                        // kg/m³
  cdBas: 0.45, cdHaut: 0.25, vCrise1: 9, vCrise2: 13, // traînée, crise de traînée
  clMax: 0.22, clPente: 0.7,       // portance de Magnus : C_L = min(0,22 ; 0,7 S), S = R|ω| / |v|
  tauRotation: 6,                   // s : amortissement de la rotation en l'air
  enBase: 0.70, enPente: 0.012, enMin: 0.45, // rebond sur le gazon : e = clamp(0,70 − 0,012 |v_n|)
  mu: 0.45,                         // frottement au contact d'un rebond
  finRebond: 0.5,                   // m/s : sous cette vitesse verticale, le ballon roule
  muGlisse: 0.40, muRoule: 0.11,    // glissement → roulement ; résistance au roulement (synthétique)
  panneauE: 0.66, panneauPente: 0.006, panneauMin: 0.45, panneauT: 0.15,
  filetE: 0.15, filetT: 0.5,
  filetBut: 0.10,
  // (bola-app#32, lot C) la poche du filet, pour une balle entrée dans le but : le filet cède (ressort amorti au-delà du
  // critique, pulsation w s⁻¹, amortissement zeta : elle ne rebondit pas), la retient (frot : la maille agrippe la balle,
  // 1/s ; la rotation meurt) puis la laisse retomber ; jusqu'à fond / cote / toit m au-delà du cadre au repos, et jamais
  // à plus de mur m derrière la ligne (le panneau du fond est à 1 m)
  poche: { w: 30, zeta: 1.35, fond: 0.34, cote: 0.22, toit: 0.24, frot: 7, rotation: 6, mur: 0.87 },
  poteauR: 0.05, poteauE: 0.55,
  vMax: 30,
};
BALLON.inertie = (2 / 3) * BALLON.masse * BALLON.R * BALLON.R; // sphère creuse
BALLON.kAir = (BALLON.air * BALLON.section) / (2 * BALLON.masse); // k_d = ρ A / 2m (× C_d)
poserTerrain('match'); // (29/12 : ici, une fois le ballon connu : le terrain dit aussi ce que son sol lui fait)

// ── le ballon contre les corps (personne n'est traversé : jambes, buste, corps au sol) ──
export const BALLE_CORPS = {
  jambes: [0, 0.9, 0.14],           // capsule verticale : du sol à 0,9 m, rayon 0,14 m
  buste: [0.9, 1.6, 0.2],           // de 0,9 à 1,6 m, rayon 0,2 m
  mur: [0, 0.9, 0.2],               // (24/12) les jambes d'un homme du mur, côte à côte avec l'autre : pas de trou entre eux (sim/mur.js)
  sol: [0.8, 0.15, 0.15],           // au sol : couché le long du cap, demi-longueur 0,8 m, à 0,15 m de haut, rayon 0,15 m
  releve: [0, 0.7, 0.18],           // pendant le relevé
  tombe: [0.02, 1.2, 1.5],          // (29/12) il tombe sur une balle arrêtée ou lente : son corps couché la chasse de tant de m par pas au plus, et elle roule à tant de m/s (elle sautait de 15 cm d'un coup) ; au-delà de tant de m/s, la balle sort d'un coup, comme avant
  glisse: [0.42, -0.45, 0.35],      // (24/12) une glissade : couché dès que son bassin est sous 0,42 m ; du haut du dos aux cuisses, le long de sa course (m)
  e: 0.3, mu: 0.5,                  // restitution, frottement tangent (part de l'impulsion normale)
  sortPasse: 0.28, axe: 0.16,       // (17/12) la passe sort du pressing : ce temps-là, un adversaire ne la contre que si elle vient droit sur lui (m de son axe)
  ignore: 0.15,                     // s : le joueur qui vient de toucher la balle ne la gêne pas
  vTibia: 0.6, eTibia: 0.15, vPerdue: 4,       // (22/12) la balle conduite poussée dans les jambes d'un adversaire (au moins vTibia m/s) y rebondit, mollement (restitution eTibia), sans changer de porteur
};

// ── le jeu de balle ──
export const JEU = {
  porteeFrappe: 0.30,               // m : du pied qui frappe au centre du ballon, à l'impact
  porteeTouche: 0.25,               // m : du pied prévu (table des pieds du clip de course) au centre du ballon
  porteeControle: 0.35,             // m : du pied (ou de la cuisse, du buste) le plus proche au centre du ballon
  touche: { thetaMax: [35, 25, 18, 12] }, // écart max de la touche à la course de la balle : pas, trot, course, sprint (°)
  passeV0: [6, 12],                 // v0 = 6 + 12 p
  frappeV0: [16.5, 13.5],             // v0 = 14 + 16 p
  finesseV0: [12, 8],                // (l'enroulée d'un coup franc)
  finesseJeu: [15.5, 8],             // (24/12) et celle du jeu : à 14-17 m/s, le gardien l'arrêtait neuf fois sur dix
  jaugeTir: 0.35,                    // (24/12) la jauge d'un humain part de cette part de la force (sim/tir-choix.js, vitesseTir)
  // (24/12) où va la frappe d'un humain, à tant du poteau (m) ; le geste, c'est sim/tir-choix.js. coin : le côté choisi au stick, qui compte
  // au-delà de tant (stick, m) ; libre : sans viser, [de près, de loin, de tant à tant (m)]. effet, portance : l'enroulée que le jeu choisit
  viseeTir: { effet: 2, portance: 0.75, coin: 0.42, libre: [0.6, 0.84, 7, 12], stick: 0.25 },
  exterieurV0: [13, 11],            // (bola-app#26) la frappe de l'extérieur du pied : un peu moins forte, l'effet inverse
  jauge: 0.9,                       // s : la jauge de puissance monte de 0 à 1
  // (bola-app#32, lot A) l'appui bref, l'élan et la charge : un appui de moins de 0,15 s part avec la puissance juste ;
  // l'élan démarre à l'appui, son impact tombe 0,13 s après (rapide), ou 0,05 s après le relâché d'une charge (l'élan
  // est tenu armé tant que la touche est tenue) ; frappe parfaite : un second appui de la frappe à 0,07 s de l'impact
  bref: 0.15, rapide: 0.13, arme: 0.05, parfait: 0.07,
  tenue: 1.6,                       // s : (22/12) une charge tenue plus longtemps part toute seule
  // (lot A) les passes au sol dosées sur la distance : elles arrivent au receveur à 9 m/s (v0 = √(va² + 2 a d), a le
  // roulement et l'air) ; chargées, la jauge règle la dose de 0,6 à 1,6 fois ; la passe puissante 1,4 fois
  passeArrivee: 9, passeRoule: 1.35, passeDose: [0.8, 0.55], passePuissante: 1.4,
  // (lot A, 22/12) la balle au pied : « aimantee » (gestes.js) jusqu'à rayon m du porteur, elle ne se prend alors qu'au tacle
  // ou à la récupération au pied. Une balle libre au sol se prend à 1,2 m par l'humain qui a appuyé sur ○ / B (qui va la
  // chercher jusqu'à 2,5 m, pendant 1 s : prendreT), à la portée du pied par l'IA (priseIA, correctifs #32). Le ressort qui
  // la ramenait au pied a disparu : la conduite et la protection se font par touches (conduite, plus bas)
  // (24/12) vPrise m/s : plus vite que ça vers lui, une balle libre ne se prend pas d'un coup, il la contrôle (gestes.js, pasControle)
  aimant: { rayon: 1.4, prise: 1.2, passe: 0.72, priseIA: 0.8, vPasse: 12.5, vLibreIA: 5.5, vPrise: 3.5, prendre: 2.5, prendreT: 1.0, garde: 1.0, gardeArme: 1.6 },
  // (15/12 nuit, Sabri : « un système qui contrôle bien le gameplay », passes plus faciles à recevoir, moins de sorties)
  // la régulation, pour l'équipe qui a les aides (le receveur, la ligne) et pour toute balle libre (la lisière) :
  //   reprendre s : le receveur humain vient au ballon même stick poussé ; il reprend la main en poussant à l'opposé ce temps-là ;
  //   ligne     [m, m/s²] : balle au pied, il s'arrête avec elle à cette distance d'une ligne, en freinant ainsi au plus, et la longe
  //             (24/12, gestes.js longerLigne ; il ne la longeait qu'arrivé dessus, et sa balle, elle, sortait) ;
  //   bande m, vBande m/s, aBande m/s² : la lisière (monde.js) ; bande: 0 la coupe.
  // (17/12, Sabri : « quand la balle est en l'air, c'est un peu hasardeux », au téléphone) la balle en l'air, avec les aides :
  //   haut m : elle se contrôle toute seule (cuisse, poitrine) sous cette hauteur, en retombant ; rayon m : le stick poussé
  //   à peu près vers sa chute y mène tout droit, jusqu'à cette distance
  // (17/12 soir, Sabri : « le jeu reste encore assez compliqué à jouer ») les aides de l'équipe d'un humain :
  //   tacleIA : la chance qu'un adversaire de l'IA tente de lui prendre la balle (0,3 avant, 0,2 entre joueurs de l'IA) ;
  //   recup m, recupAxe, recupT s : son joueur tenu, sans la balle, la reprend du pied tout seul quand elle est devant lui
  //   à moins de recup (cos de l'angle : recupAxe), au plus une fois toutes les recupT ; recup: 0 coupe l'aide
  //   tir : la part d'erreur retirée à ses frappes ; tropCharge : la jauge au-delà de laquelle sa frappe monte (0,88 sans aide) ;
  //   pendant l'armé de sa passe ou de sa frappe, l'IA ne lance pas de tacle (ia.js)
  aideHumain: { tacleIA: 0.08, recup: 1.05, recupAxe: 0.6, recupT: 1.1, tir: 0.5, tropCharge: 0.94 },
  // (22/12) la passe cherche le couloir (gestes.js, ouvrirCouloir) : angle au plus (rad), pas que son receveur peut faire de
  // côté (m), ce qu'un adversaire couvre debout (corps, m) et en tendant la jambe (jambe, m) une fois qu'il a réagi (s)
  couloir: { angle: 0.3, pas: 1.7, corps: 0.45, jambe: 0.5, reaction: 0.12 },
  receveur: { portee: 0.2, q: 0.8, vMax: 17 }, // (17/12 soir) le contrôle de celui que la passe vise : portée en plus (m), qualité plancher, jusqu'à cette vitesse (m/s)
  controleA: 0.58, // (21/12) m, du corps à la balle : où le pied d'un contrôle la rencontre
  ouverture: 0.7, // (17/12) rad : l'angle dont le receveur d'une passe s'ouvre vers sa suite, au lieu de l'attendre de face
  aerien: { haut: 1.5, rayon: 4.5 },
  regul: { reprendre: 0.3, ligne: [0.45, 9], bande: 3.5, vBande: 9, aBande: 12 },
  // (15/12, Sabri : « le ballon, il avance pas de manière télécommandée devant le joueur […] il y a un pied qui fait
  // partir le ballon, peut-être un autre qui le reprend ») la conduite par touches (gestes.js, conduireParTouches) : entre
  // deux touches la balle est libre (elle glisse puis roule, ballon.js). touches: false rend l'aimant de #32.
  //   portee  m : le pied atteint la balle jusque-là (au-delà, jusqu'à aimant.rayon, il ne la touche que pour la ramener) ; pres + presV × v : où le joueur la reprend, devant lui ;
  //   jambe   m, du corps à la balle : la jambe tendue, il n'y a pas de touche plus loin ; fente m/s : il se fend vers elle ;
  //   tour    m : (22/12) jusque-là le pied passe à côté de la balle et la pousse de l'intérieur ou de l'extérieur ; plus loin, du dessus ;
  //   change  rad : le stick a tourné d'autant depuis la dernière touche, la balle doit l'apprendre (le corps va à elle) ;
  //   retient m/s² : pendant ce temps, une balle qui file plus vite que lui freine d'autant de plus ;
  //   relance s : après un demi-tour, le pied qui vient de pousser repasse devant et emmène la balle ;
  //   vue s, largeur m : (21/12) un pied qui passera sur la balle dans ce temps, à cet écart de côté, la touche (foulee.js) ;
  //   min     s entre deux touches ; rot : part de rotation de roulement donnée par le pied (0 = elle glisse d'abord,
  //   freine vite et le joueur la rattrape ; 1 = elle roule tout de suite) ; lat : m, de part et d'autre de l'axe (un
  //   pied puis l'autre au trot) ; zoneLat m : au-delà, de côté, il la corrige ; dv m/s : l'écart de vitesse au plus
  //   (dvSous : quand il la joue sous lui, d'un pas pressé) ; tMax s : en virage, la touche suivante au plus tard ;
  //   serre   (22/12) un adversaire arrive devant (à moins de `de` m dans `h` s, à fond `sur` m plus près, l'écart de côté compté
  //   `cote` fois) : il la garde plus près de lui (gestes.js, serrer)
  //   poussee (24/12) la touche en ligne droite (gestes.js pousserDevant) : tMax s, jusqu'où il compte ses pas ; loin m : l'avance qu'elle
  //   prend au plus (serre : quand un adversaire arrive) ; roule : la part de sa rotation que le pied lui laisse, au trot, en sprint ; rien :
  //   celle qu'il lui donne quand elle ne roulait pas ; but m : à cette distance du but adverse, il la garde un pas plus près ; lance m/s :
  //   au-dessus, il a fini d'accélérer, il la garde aussi un pas plus près
  conduite: { poussee: { tMax: 1.2, loin: 1.25, serre: 0.8, roule: [0.5, 0.7], rien: 0.35, but: 10, lance: 6.2 }, touches: true, portee: 1.15, jambe: 0.66, tour: 0.58, fente: 2.2, pres: 0.33, presV: 0.03, min: 0.08, vue: 0.1, largeur: 0.29, rot: 0.2, tMax: 0.75, dvSous: 2.3, dv: 6, lat: 0.11, zoneLat: 0.27, change: 0.5, retient: 7, relance: 0.12, serre: { h: 0.3, de: 4.2, sur: 1.7, cote: 1.3 } },
  aide: { pouce: 1, manette: 0.5, ia: 0 },
  coneAide: { pouce: (45 * Math.PI) / 180, manette: (30 * Math.PI) / 180 },
  duree: 150,                       // s : un match
  engagement: 1.1, intro: 1.6, butPause: 3.2, butFete: 1.9, // (butFete : ce qui reste au moins à un buteur pour fêter, une fois debout)
  // (bola-app#26, lot 2) les fautes légères, avec l'avantage : RÈGLE BOLA À FAIRE VALIDER PAR SABRI (jusqu'ici, aucune
  // faute sifflée, décision de #23). false = plus aucune faute (le jeu redevient celui de #23 : la chute suffit).
  fautes: true,
  avantage: 2.5,                    // s : l'équipe fautée garde (ou reprend) la balle dans ce délai : l'avantage joue
  coupFranc: { distance: 3, calme: 0.6 }, // m : les adversaires, tant que la balle posée n'est pas jouée ; (24/12) l'écart de sa frappe, balle posée
  // (23/12, Bola : « marquer un temps de pause avant de jouer les corners […] que le joueur se retrouve derrière la balle ») la balle arrêtée
  // (sim/arrets.js) : pause s, au moins, avant qu'on puisse la jouer ; recul m, du tireur à la balle ; va m/s : il y va ; regarde s : l'IA lève
  // la tête, puis la joue ; tour m/s : ses pas autour d'elle ; patience s : au bout, l'IA la joue pour un humain qui ne fait rien ; rentre m :
  // la balle du corner, dans le terrain. (25/12) sort s : au corner, la balle dehors, la télé la suit encore, puis l'image coupe et chacun est à sa
  // place : la pause ne compte plus que le temps de lire l'image (avant, 4,2 s d'attente en tout, le temps que le tireur y aille) ; signe s : il lève le
  // bras, et ses partenaires partent, avant qu'il s'élance. Le coup franc de même : coupe s, le temps de voir la faute, puis chacun est à sa place, le
  // mur aussi, et la pause compte depuis le coup de sifflet (avant, 3,3 s devant un mur, le temps qu'ils y aillent). La touche aussi : sort s, le temps
  // de la voir sortir et taper le panneau (avant, elle sautait d'un mètre jusqu'à la ligne, sous nos yeux, et on attendait 2,3 s). La sortie de but :
  // sort s, tir s après une frappe, puis le gardien a la balle dans les gants, chacun est à sa place, et il cherche à qui la donner, regarde s
  arrets: {
    corner: { sort: 0.95, pause: 0.6, recul: 1.25, va: 4.6, regarde: [0.8, 1.5], signe: 0.3 },
    touche: { sort: 0.55, pause: 0.5, recul: 0.9, va: 5, regarde: [0.25, 0.6] },
    sortieBut: { sort: 0.95, tir: 1.15, regarde: [0.3, 0.7] },
    coupFranc: { coupe: 0.8, pause: 1.5, recul: 1.3, va: 4.6, regarde: [0.8, 1.5] },
    tour: 2.4, patience: 8, rentre: 0.3, loin: [4.5, 0.4, 1.8],
  },
};

// ── l'élan (Sabri, 17-18/11/2026 : « le gameplay du jeu est celui ressenti de super pouvoirs », « comme si c'était un jeu
// de combat, sauf que c'est du foot », « faire sentir la férocité, la nervosité ») ──
// Une jauge par équipe, de 0 à 1, en trois crans. Elle monte avec le jeu engagé (gains ci-dessous, par événement de la
// simulation) et un peu avec le temps ; elle relève la vitesse de pointe de toute l'équipe ; elle se dépense : un cran
// pour une percée (L3 / stick gauche cliqué), deux crans pour une frappe surpuissante (frappe armée à 85 % au moins).
// RÈGLE BOLA À FAIRE VALIDER PAR SABRI. actif: false = le jeu d'avant (aucune jauge, aucun pouvoir).
// (23/12) il vient d'éliminer son défenseur (elimine.js) : dès que son geste finit, tant de secondes, à v m/s au moins s'il pousse le stick
export const ELANCE = { duree: 0.55, v: 6.3 };

export const ELAN = {
  actif: true,
  parSeconde: 0.012,                // la jauge monte seule : pleine en 83 s sans rien faire
  gains: { controle: 0.04, vol: 0.16, epaule: 0.10, arret: 0.10, contre: 0.06, geste: 0.10, uneDeux: 0.10, butEncaisse: 0.30, charge: 0.08 },
  vitesse: 0.09,                    // part de vitesse de pointe en plus, jauge pleine (7,4 → 8,1 m/s)
  percee: { cout: 1 / 3, duree: 0.32, a: 48, v: 10.2, vBalle: 8.6, portee: 1.05, desequilibre: 0.8, balle: 6.5, repos: 0.9 },
  frappe: { cout: 2 / 3, seuil: 0.85, v: 1.26, erreur: 0.5 }, // la frappe surpuissante : 26 % plus vite, deux fois plus droite
};

// ── les duels (bola-app#26, lot 2) ──
export const DUELS = {
  // le tirage de maillot : un défenseur collé derrière le porteur (moins de 0,75 m entre les centres) qui le tient
  tirage: { portee: 0.78, frein: 0.15, desPorteur: 2.0, desTireur: 1.8, faute: 0.8, repos: 1.5 }, // (des : par seconde, contre le retour de 1,5/s)
  // la protection : le porteur qui protège recule dans le défenseur collé dans son dos (N), et le déséquilibre un peu
  dos: { force: 420, des: 2.2 },     // (des : par seconde)
  // le tacle debout contré : la balle sous le pied du porteur (moins de 0,42 m), les deux pieds la touchent ensemble
  // (bola-app#32 : la balle aimantée se tient à 0,36-0,5 m devant le pied au pas ; « sous le pied » va jusqu'à 0,52 m, avant
  // 0,42 ; lot A2, point 15 : l'issue ne se tire plus au sort (une fois sur deux avant) — le défenseur pile dans l'axe du
  // porteur, à moins de 10° (axe : cosinus), rencontre son pied sur la balle : contrée ; un peu de côté, il la prend)
  contre: { pied: 0.52, axe: 0.985 },
};

export const ROLES = ['G', 'D', 'L', 'R', 'A'];
/** la formation : x (m) et profondeur f (-1 = sa ligne de but, 1 = celle d'en face), sans la balle */
export const FORMATION = { D: [0, -0.56], L: [-4.6, -0.12], R: [4.6, -0.12], A: [0, 0.32] };
export const ENGAGEMENT = { D: [0, -0.62], L: [-5, -0.28], R: [5, -0.28], A: [0, -0.24] };

/** le sens d'attaque d'une équipe, en z : les Noirs (0) montent vers -z, les Blancs (1) descendent vers +z */
export const sens = (e) => (e === 0 ? -1 : 1);
/** le z de la ligne du but que défend l'équipe e */
export const butDe = (e) => -sens(e) * LB;
