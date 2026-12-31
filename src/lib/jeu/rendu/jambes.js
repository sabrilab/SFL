// Les jambes des joueurs de champ : des pas posés dans le monde, un pied qui se déroule, une jambe qui va à la balle
// (21/12, Sabri : « des rigs animés qui se rapprochent le plus possible du mouvement naturel humain », « une grosse
// compréhension du ballon et de l'impact que chaque pied a sur le ballon »).
//
// Avant, la jambe rejouait le clip et un verrou tirait le pied vers sa place au sol pendant l'appui : la semelle flottait
// ou s'enfonçait de quelques centimètres, un arrêt gelait la foulée en l'air, un virage tordait la jambe posée. Ici, le
// clip (la capture de mouvement) donne le style du pas, et ce module décide où chaque pied est dans le monde :
//
//   · en appui, le pied est planté : sa semelle ne bouge plus sur l'herbe. Il se déroule autour du talon (pose), puis
//     de l'avant du pied (poussée, le talon se lève, les orteils plient). Quand la jambe devient trop courte pour le
//     suivre, le talon se lève davantage, puis le bassin descend, puis le pied quitte le sol ;
//   · en l'air, il part exactement de l'endroit où il était posé et rejoint le trajet du clip en douceur ; il se repose
//     là où le corps en aura besoin : plus loin devant au freinage, à l'extérieur du virage, sous le corps au départ ;
//   · à l'arrêt, il se replace par de vrais petits pas, un pied à la fois, au lieu de glisser ou de pivoter sur place ;
//   · pour toucher la balle, le pied choisi par la simulation (sim/gestes.js) quitte son trajet : la bonne surface
//     (intérieur, cou-de-pied, extérieur, semelle, talon) arrive contre la peau du ballon à l'instant du contact, avec
//     l'orientation de la cheville qui va avec, puis accompagne la balle avant de reprendre le pas ;
//   · hors contact, ni le pied ni le tibia n'entrent dans le ballon ;
//   · (22/12) chaque pied reste au sol aussi longtemps que chez un homme à cette vitesse (partAuSol, volMax), finit de pousser sur
//     la pointe, et se pose devant sa hanche, là où la jambe arrive vraiment (devantPose) ; en l'air il a de l'élan : un pas qui
//     change d'avis (un appui pressé, une balle qui arrive) ne le téléporte plus (suivre) ;
//   · (26/12) en l'air, le genou ne change pas de vitesse d'un coup (amortirGenou) et la cuisse ne tourne pas plus vite que celle d'un
//     homme (retenirCuisse) ; un pied qui quitte l'herbe garde l'élan qu'il avait ;
//   · (26/12) les jambes ne se passent plus au travers : chaque pied reste de son côté de la ligne où le joueur avance, et contourne
//     celui qui est posé (LIGNE, suivreLigne, contourner) ;
//   · (26/12) un pied tourné sous le genou : la cheville en prend 45°, la hanche le reste (PAS.tord), et dans un geste il pivote avec le corps ;
//   · (26/12) la jambe qui arme une passe ou une frappe n'a plus de sursaut quand le pied frôle la balle (PAS.elanTir) ;
//   · (29/12) un geste qui commence ou finit rend les jambes à la pose pendant 0,16 s (ctx.libre, animateur.js) : le pied que la foulée vient de
//     poser, ou qui porte encore le corps, reste dans l'herbe (P.garde, PAS.porte), et celui dont c'est l'heure descend quand même (PAS.tombe,
//     P.finDans, P.tard) ; après un contrôle en pleine course, le joueur ne flotte plus avant sa passe ;
//   · (30/12) le genou d'une jambe presque tendue ne tremble plus : en l'air, ce qui repart en sens inverse à chaque image s'en va (sansTrembler),
//     et en marchant le talon se rabat plus doucement à la pose (PAS.talonCalme) ;
//   · (31/12) un coureur ne se pose plus la jambe raide : à la fin du pas, elle ralentit avant d'être droite (PAS.arrive, arriver) ; le genou
//     claquait de 20 à 30° en une image dès que le pied touchait l'herbe ;
//   · (31/12, lot 63) un pied ne saute plus d'un coup, visible surtout au ralenti (tools/jeu-banc-ralenti.ts) : ce qu'on ajoute à une jambe pour
//     l'œil (l'écart d'amortirGenou, celui du ballon, celui des deux jambes) ne revient jamais dans son élan ni dans l'angle d'où repart l'image
//     d'après, et se rend à vitesse bornée (rendreEcart, PAS.rendBalle, COTE.cede) ;
//   · pendant un dribble dessiné (ctx.figure, rendu/figures.js), la fiche du geste dit où vont les pieds ; tout le reste (l'appui
//     planté, le déroulé, le bassin qui descend, la cinématique inverse) est le même.
//
// Tout se calcule dans le repère du monde, sur les os et la forme de la chaussure (rendu/pied.js), sans allocation par image. Rien ici ne
// change une position de jeu.
import * as THREE from 'three';
import { CLIPS } from '../sim/clips.js';
import { AXE, peau, peauPres, sortie, toucheEn } from './pied.js';
import { EQUILIBRE, profondeur } from './elan.js';

const clamp = THREE.MathUtils.clamp;
const DEG = Math.PI / 180;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const mod1 = (x) => ((x % 1) + 1) % 1;
const angle = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/** Les réglages des pas (mètres, secondes, radians). */
export const PAS = {
  marche: 0.42, arret: 0.24,        // m/s : au-dessus, la foulée commande ; en dessous, les pieds tiennent leur place
  ecart: 0.13, tour: 32 * DEG,      // à l'arrêt, un pied se replace au-delà de cet écart ou de cet angle
  petit: 0.23, petitMax: 0.34,      // durée d'un petit pas sur place
  airMin: 0.13, airMax: 0.4,        // durée d'un pas en l'air, au plus court et au plus long
  airTrop: 0.85,                    // s : un pied qui resterait plus longtemps en l'air se pose (il s'arrête en route)
  tombe: 3,                         // (29/12) m/s : un pied dont c'est l'heure de se poser et que la pose d'un geste retient en haut descend à cette vitesse
  porte: [2.5, 0.24, 0.3],          // (29/12) un geste commence en pleine course (m/s au moins) : le pied posé porte encore le corps, tant de s au plus, tant que sa hanche n'est pas à tant de m devant lui
  finit: 0.12, presse: 0.04,        // s : en trottinant, un pied en l'air si près de se poser finit son pas ; un autre a ce temps-là avant d'être pressé (26/12, personne ne flotte)
  devant: 0.0135, devantMax: 0.24,  // la pose à l'opposé de l'accélération (m par m/s²) : freinage, virage
  talonMax: 78 * DEG,               // le talon se lève jusque-là avant que le pied ne quitte le sol…
  utile: [18 * DEG, 42 * DEG],      // (26/12) … si ça rapproche la cheville de la hanche : de rien à tout (utile, plus bas)
  bascule: 50 * DEG,                // … sur l'avant du pied d'abord ; au-delà, il finit de pousser sur la pointe (22/12)
  avance: 0.02,                     // s : le talon se lève pour la hanche telle qu'elle sera dans ce temps-là
  appuiMin: 0.085,                  // s : un pied qui vient de se poser porte au moins ce temps-là
  ecarte: 2,                        // (30/12) m/s : un pied planté s'écarte du ballon qui passe à cette vitesse au plus
  rendBalle: 6,                     // (31/12) m/s : en l'air, ce dont le ballon l'a écarté se rend à cette vitesse au plus
  bassin: 0.085,                    // la descente du bassin au plus
  // (25/12) demi-tour, arrêt : un pied posé plus loin que libre (m, à plat) attire le bassin vers lui (part, m au plus)
  loin: { libre: 0.36, part: 0.7, max: 0.22, talon: 42 * DEG, tolere: 0.03, va: 4.5, pas: [0.4, 0.02], elan: 40 },
  fente: 0.15,                      // (22/12) et pour aller chercher une balle au bout de la jambe : il se fend
  tendue: 0.985,                    // la part de la longueur de jambe qu'on s'autorise
  arrive: [0.93, 0.035, 0.35, 0.25], // (31/12) la fin du pas : la jambe ne dépasse plus 93 % de sa longueur que de moins en moins, 96,5 au bout (arriver)
  detend: 0.05,                     // s : … et en l'air, elle rend cette longueur en tant de temps après le départ du pied (detendre), en douceur (26/12)
  pose: 20 * DEG,                   // le pied qui descend se redresse : la pointe (ou le talon) pas plus bas que ça
  tordu: 58 * DEG,                  // l'angle entre le pied posé et le corps au-delà duquel le pied se relève
  tord: { libre: 45 * DEG, hanche: 40 * DEG, perd: [125 * DEG, 170 * DEG], vite: 45 }, // (26/12) un pied tourné sous le genou : ce qu'en prend le bas de la jambe, puis la hanche ; à l'opposé, il n'y a plus de côté
  pivote: 45 * DEG,                 // … et dans un geste, celui où il pivote sur l'avant du pied, avec le corps (26/12 : sur un piqué, le pied d'appui regardait derrière lui)
  genou: 1250 * DEG,                // rad/s : l'ouverture ou la flexion la plus vive du genou, en course et dans un virage…
  genouGeste: 1750 * DEG,           // … dans un geste ou un contact avec la balle…
  genouTir: 2300 * DEG,             // … et dans le fouet d'une frappe (rendu/frappes.js)
  cheville: 1300 * DEG,             // rad/s : la rotation la plus vive de la cheville
  vrille: 1400 * DEG,               // rad/s : le genou autour de la jambe
  cuisse: 1600 * DEG,               // rad/s : (26/12) la cuisse d'une jambe en l'air
  cuisseBalle: 0.5,                 // (31/12) … et de combien plus vite, juste avant de toucher la balle
  elan: 230, elanGeste: 900,        // m/s² : ce qu'un pied en l'air accélère ou freine au plus, en course ((31/12) 340 avant : un vrai pied filmé ne dépasse
                                    // presque jamais 230 hors d'une frappe, même en plein sprint) ; dans un geste, vers la balle
  lache: 9, rend: 5.5,              // m/s : (31/12) à quelle vitesse au plus, vue du corps, un pied quitte la balle ; et celle à laquelle il revient à sa foulée
  versBalle: 13,                    // m/s : (31/12) vu de sa hanche, un pied ne va pas plus vite que ça, en moyenne, vers la balle : appelé au dernier moment, il
                                    // va aussi près qu'il peut. Sans cette borne il partait à 30 m/s et s'envolait devant le joueur
  elanTir: 260, libre: 0.14,        // (26/12) m/s² : l'armé d'une passe ou d'une frappe, et l'appui qui vient ; s : si près du contact, le pied qui frappe est rendu à la fiche
  genouElan: 20000 * DEG,           // rad/s² : (26/12) en l'air, le genou ne change pas de vitesse plus vite que ça…
  talonElan: 32000 * DEG,           // rad/s² : (26/12) le talon d'un pied posé ne change pas de sens d'une image à l'autre (deux fois plus vif à 5,5 m/s : un sprinteur pousse)
  talonCalme: [0.25, 1, 2.5],       // … et (30/12) quatre fois moins vif en marchant (part, m/s, sur combien) : à la pose, il se levait et se rabattait de 9° en une image
  genouRend: 0.16, passe: 0.035,    // s : … et rend ce qu'il a retenu dans ce temps-là, au plus tard quand le pied se repose ; m : sans que la semelle passe plus bas que ça, si le pas la voulait plus haut
  net: { image: 0.018, fin: 0.25 }, // (30/12) ce qui repart en sens inverse à chaque image s'en va (sansTrembler) : tout à cette durée d'image au plus, de moins en moins au-delà ; plus rien dans la fin du pas
};

/**
 * (22/12) La passe du tac au tac (sim/gestes.js, passeVive) : le pied ne va pas seulement se poser contre la balle, il la frappe.
 * Il prend son élan de l'autre côté (recul : m), en passant au-dessus d'elle (par : m), et revient ; puis il file avec la balle, sur sa
 * lancée (suite : m/s, amorti : s), monte (haut : m) la pointe vers le bas (tangage), et rend la main à la foulée (tient, puis rend :
 * s). Plus il court, moins il monte : il lui reste juste le temps de se poser.
 */
const VIF = {
  talon: { recul: 0.17, par: 0.2, suite: 6.4, amorti: 0.09, haut: 0.2, tangage: 46, tient: 0.09, rend: 0.2 },
  exterieur: { recul: 0.1, par: 0.03, suite: 5, amorti: 0.07, haut: 0.1, tangage: 14, tient: 0.07, rend: 0.17 },
  interieur: { recul: 0.12, par: 0.03, suite: 5, amorti: 0.07, haut: 0.1, tangage: 8, tient: 0.07, rend: 0.17 },
};

/** (22/12) L'élan pris à l'arrêt : où attend le pied qui va frapper, vu de sa hanche (derrière, sur le côté : m), et son talon levé. */
const ARME = { derriere: 0.3, cote: 0.05, talon: 24 * DEG };

// Les surfaces du pied : où l'on vise (s, le long de l'axe du pied depuis la cheville), le tangage au contact (pointe vers le bas : +),
// l'angle de la pointe par rapport à la direction de la balle (vers l'extérieur de la jambe : +) et la pente du contact (la balle prise
// sous son centre : +). La distance, c'est la vraie forme de la chaussure qui la donne (23/12, rendu/pied.js).
export const SURFACES_PIED = {
  avant: { s: 0.19, tangage: 24, lacet: -8, pente: 24 },
  exterieur: { s: 0.185, tangage: 20, lacet: -48, pente: 18 }, // (22/12 : le bord avant ; plus en arrière, les orteils entraient de 3 cm)
  interieur: { s: 0.062, tangage: 4, lacet: 78, pente: 12 },
  // (23/12 : la pointe plus basse et plus ouverte ; à 50°, seuls les orteils touchaient, les lacets restaient à 3 cm du ballon)
  coudepied: { s: 0.115, tangage: 57, lacet: 20, pente: 6 },
  sous: { s: 0.17, tangage: 12, lacet: 14, pente: 40 },
  pointe: { s: 0.2, tangage: 14, lacet: 0, pente: 10 },
  talon: { s: -0.045, tangage: 8, lacet: 180, pente: 8 },
  semelle: { s: 0.1, tangage: -8, lacet: 0, pente: -90 },
  plat: { s: 0.125, tangage: 4, lacet: 8, pente: 64 }, // (22/12) le dessus du pied, à plat sous une balle qui retombe (sim/aeriens.js)
  // (23/12) l'arc-en-ciel : l'intérieur du pied, la pointe basse et le genou ouvert (« genou » : la part du pied dans le plan de la jambe),
  // qui roule la balle le long du mollet de l'autre jambe ; puis le talon de celle-ci, qui remonte sous elle
  enroule: { s: 0.05, tangage: 30, lacet: 74, pente: 4, genou: 0.95 },
  talonHaut: { s: -0.03, tangage: 72, lacet: 0, pente: 78 },
};

// (22/12) la part du temps où un pied est au sol, à chaque vitesse (m/s) : celle d'un homme qui marche, trottine, court. Les captures
// ne notent que l'appui franc (0,21 du cycle en course lancée, 0,26 à 0,30 en vrai) : les joueurs flottaient, deux pieds en l'air
// un sixième de seconde à chaque pas
const AUSOL = [[0, 0.64], [1.4, 0.61], [2, 0.5], [2.6, 0.42], [3.5, 0.365], [4.5, 0.325], [5.5, 0.295], [6.5, 0.27], [8, 0.235]];
export function partAuSol(v) {
  for (let i = 1; i < AUSOL.length; i++) if (v < AUSOL[i][0]) { const [a, x] = AUSOL[i - 1], [b, y] = AUSOL[i]; return x + ((y - x) * (v - a)) / (b - a); }
  return AUSOL[AUSOL.length - 1][1];
}

/**
 * De combien (m) un pied se pose devant sa hanche, à la vitesse s, en poussant de a m/s² : loin en course, sous le corps au départ. (26/12)
 * En marchant aussi, 25 cm : posé à 14, il repartait trop tôt, l'autre se posait trop tôt à son tour, et les pas ne revenaient plus dans
 * le rythme du corps. (31/12, lot 66) Et 4 cm plus loin en trottinant, comme de vrais coureurs filmés : la cuisse à 36° devant lui quand le pied touche l'herbe.
 */
export const devantPose = (s, a) => (s < 4 ? 0.08 + 0.045 * s + 0.125 * clamp(s / 1.1, 0, 1) * clamp((2.6 - s) / 1.2, 0, 1) : 0.26 + 0.02 * (s - 4)) + 0.04 * clamp((s - 1.9) / 0.8, 0, 1) * clamp((6.5 - s) / 1.5, 0, 1) - 0.02 * Math.max(0, a);

/**
 * (22/12, au soir) La hauteur (m) où un pied en l'air passe au moins à côté de l'autre : au ras de l'herbe quand on marche, à mi-tibia
 * en course. Un pied levé en retard ne prenait que la fin du pas de la capture, déjà en bas : il rasait l'herbe, une fois sur cinq en
 * trottinant (« il patine »). s : m/s ; T : la durée du pas (s) ; u : où il en est (0 → 1).
 */
export const passage = (s, T, u) => Math.min(clamp(0.042 * (s - 0.9), 0, 0.15), 3 * T * T) * (u < 0.42 ? lisse(u / 0.42) : lisse((0.95 - u) / 0.42));

/**
 * (26/12, Bola : « les mouvements ne font pas du tout humains […] attirée vers le bas, des pantins ») La marche. La capture est celle d'un homme
 * aux jambes plus longues que les nôtres, à grandes enjambées : le genou qui porte restait plié de 29° d'un bout à l'autre de l'appui, le bassin
 * 3 cm trop bas. Un marcheur passe au-dessus de sa jambe presque tendue ; son talon ne se lève qu'une fois la jambe tendue derrière lui.
 *   de, a (m/s) : où c'est un marcheur, et où il trottine déjà ; genou : ce qui en reste plié quand la jambe porte ; derriere : … quand elle est
 *   derrière lui, et pousse : … quand le pied va quitter l'herbe, en `lache` s après la pose de l'autre ; leve : le talon au plus haut, le pied s'en va ;
 *   min, max (m) : ce que le bassin descend et monte au plus, au ressort près (rad/s) ; pour le calculer, talon : de combien le pied qui porte peut se
 *   lever (l'autre en l'air, puis posé), de roule[0] à roule[1] m derrière la hanche ; tendue : la jambe la plus longue (part de sa longueur)
 */
export const MARCHEUR = { de: [0.3, 0.8], a: [1.8, 2.1], genou: 15 * DEG, derriere: 11 * DEG, pousse: 38 * DEG, lache: 0.11, talon: [30 * DEG, 58 * DEG], roule: [0.1, 0.34], leve: 62 * DEG, max: 0.035, min: -0.02, ressort: 38, tendue: 0.996 };

/**
 * (26/12) Sa sœur, la poussée d'un coureur, du petit trot au sprint. À toutes les allures, le talon montait trop tôt : la jambe se retrouvait
 * trop courte, le genou claquait droit en trois images (à 5 m/s : 42, 42, 38, 20, puis 5°), et le pied ne suivait plus.
 *   de (m/s) : où il court ; flechi → tendu : le genou, du passage sous la hanche à la fin de la poussée, de roule[0] à roule[1] m derrière elle ;
 *   leve : le talon au plus haut (il s'en va avant : d'autant plus tôt qu'il court vite) ; avance (s) : la hanche visée un peu en avant ; vol (s) :
 *   le temps que les deux pieds passent en l'air de plus, en trottinant, pour qu'il parte sa poussée finie ; emmene : jusqu'où (part du pas) c'est la
 *   jambe qui emporte le pied, qui ne peut pas rester en arrière et la retendre
 */
export const COUREUR = { de: [1.8, 2.1], flechi: 36 * DEG, tendu: 17 * DEG, roule: [0.02, 0.28], leve: 68 * DEG, avance: 0.012, emmene: 0.4, vol: 0.04 };

/**
 * (31/12, lot 66, Bola : « beaucoup plus humaines, beaucoup plus naturelles ») La foulée : le chemin d'un pied en l'air, vu de sa hanche. Nos captures de
 * trot sont celles d'un coureur sur tapis qui jette ses talons derrière lui : à 3 m/s la cheville montait à 59 cm (de vrais coureurs filmés : 25 à 43), la
 * jambe traînait un dixième de seconde de trop, revenait en retard, et au démarrage le pied se posait presque sous le corps. Mesuré sur 24
 * foulées filmées, de 2,4 à 6 m/s : le pied quitte l'herbe à la vitesse de l'herbe, monte vite, passe sous la hanche aux trois cinquièmes du pas, va loin
 * devant, et revient chercher l'herbe à la vitesse de l'herbe. Où il part, où il se pose : le reste de ce fichier ; entre les deux, ce chemin-là.
 *   de, a (m/s) : où il court, et où la capture du sprint reprend la main ; cap : il court devant lui, pas de côté (cosinus) ; part, revient : ce que le
 *   pied a de la vitesse de l'herbe en la quittant, et en la retrouvant ; sous (m) : la cheville au plus haut, de tant sous la hanche en trottinant (le
 *   genou plié de 100°), et ce que la vitesse lui rend (par (m/s)², au-delà de 2 m/s), au moins ; genou (m) : ce qu'elle doit à sa façon de courir
 *   (demarche.js) ; monte, descend (part du pas) : quand elle y est, et en combien elle redescend ; suit (s) : il entre dans ce chemin, et en sort, en
 *   tant de temps ; passe : ce qui reste de `passage` ;
 *   tend, releve : la cheville, la pointe tendue derrière lui, puis relevée quand le pied passe sous lui (dans la capture il pendait, 15 à 25° de trop) ;
 *   pied : la part qu'il en prend, de tient[0] à tient[1] du pas
 */
export const FOULEE = {
  de: [1.9, 2.6], a: [5.2, 6.5], cap: [0.6, 0.9], part: 0.78, revient: 0.85, sous: [0.475, 0.019, 0.15], genou: 0.12, monte: 0.38, descend: 0.55, suit: 0.1, passe: 0.6,
  tend: 23 * DEG, releve: 13 * DEG, pied: 0.8, tient: [0.15, 0.9],
};

/**
 * (26/12) Les jambes ne se passent plus au travers (2,5 % des images, un tibia dans l'autre ; une sur dix quand il filait de côté). Le trajet
 * d'un pied vient d'une course droit devant : le bassin qui tourne, ou qui va de biais, amenait la jambe libre en plein dans celle qui porte.
 * Un joueur qui file de côté croise ses pas devant ou derrière, sans se toucher, parce que chaque pied reste de son côté de la ligne où il avance.
 *   cote : un pied se pose au moins aussi loin de cette ligne, de son côté ; passe : il passe à côté du pied posé, et de biais, encore plus loin
 *   (biais), tant que l'un n'est pas à plus de long devant l'autre ; arret : presque arrêté, un pied se pose sous sa hanche, de son côté du corps ;
 *   avance (s), tour (rad) : à petits pas, le pied se pose tourné là où le corps aura tourné
 * (31/12, comparé à de vrais pieds filmés) Ce détour était pris en une image, jusqu'à un mètre : celui de ton joueur, 96 fois par minute, sautait de plus
 * de 6 cm. Un homme le voit venir : prevoit (s), il se décale pour l'endroit où il sera ; suit, rend (rad/s) : deux ressorts, il s'écarte vif, il revient
 * doux ; plus (m), l'écart au plus ; vire (rad/s) : le côté par où il passe tourne avec sa course, il ne se renverse pas ; va (m/s) : de quelle allure,
 * sur combien, la ligne est celle de sa course et plus celle de ses hanches.
 */
export const LIGNE = { cote: 0.025, passe: 0.11, biais: 0.17, long: 0.32, arret: 0.05, avance: 0.08, tour: 0.7, prevoit: 0.07, suit: 30, rend: 9, plus: 0.4, vire: 9, va: [0.3, 1.2] };

/**
 * (30/12) Deux jambes côte à côte (ecarterJambes) : libre (m), de l'axe d'un tibia à l'autre, au moins ; le pied en l'air s'écarte de max (m)
 * au plus, par un ressort sans rebond (31/12 : vite et rend, rad/s, pour s'écarter et pour revenir), et il le voit venir (prevoit, s) ; au-dessus d'un
 * joueur couché, l'écart vient et s'en va tout de suite, sans rien prévoir (couche, m/s ; sinon il le pousse sur lui) ; près de la balle, il cède à
 * cede m/s au plus (sansBalle) ; tourne (rad/s) : le côté où passe chacune ; les genoux s'ouvrent de genou (rad) au plus, à ouvre (rad/s), peu quand
 * tourner autour de la jambe ne les écarte pas (mou, m²).
 */
export const COTE = { libre: 0.13, vite: 60, rend: 15, prevoit: [0.03, 0.06], couche: [6, 1], cede: 8, max: 0.16, tourne: 15.7, genou: 28 * DEG, ouvre: 400 * DEG, mou: 0.0015 };
/** (31/12, lot 64) Une balle qui passe à plus de tant de m/s, vue de l'herbe et vue du pied : elle n'est dans la chaussure que le temps d'une image ou deux, le pied ne fait pas un bond pour elle. */
export const FILE = 12;
/** (31/12) Une jambe tapée par la balle (cogner) : le pied à pres (m) au plus de la balle, part (m) au plus, en tant de temps, et revient en tant (s). */
export const COUP = { pres: 0.55, part: 0.17, en: [0.06, 0.28] };
/** Le temps (s) que les deux pieds peuvent passer en l'air ensemble : aucun quand on marche, un dixième de seconde en course. */
export const volMax = (s) => (s < 1.6 ? 0 : s < 3.5 ? 0.047 * (s - 1.6) : Math.min(0.14, 0.09 + 0.018 * (s - 3.5)));

// les appuis d'un cycle, comptés depuis la pose du pied gauche : { g, d } durées d'appui, r : la pose du pied droit
const cycles = new Map();
export function appuisCycle(nom) {
  if (cycles.has(nom)) return cycles.get(nom);
  const A = CLIPS[nom]?.appuis;
  let c = null;
  if (A?.[0]?.length && A?.[1]?.length) {
    const tours = A[0].length; // (le clip de conduite fait deux foulées)
    const cal = A[0][0][0];
    const dur = ([a, b]) => mod1(b - a) * tours || 0.3;
    let g = 0, d = 0; for (const iv of A[0]) g += dur(iv); for (const iv of A[1]) d += dur(iv);
    let r = mod1((A[1][0][0] - cal)) * tours; r = mod1(r);
    c = { g: g / A[0].length, d: d / A[1].length, r };
  }
  if (c) cycles.set(nom, c);
  return c;
}

/** (23/12) Un réflexe (rendu/reflexes.js) : le pied qui porte se relève quand la hanche est à tant devant lui (m). */
const REFLEXE_LACHE = 0.36;

/** (22/12) Les pas glissés de la garde : l'enjambée au plus de part et d'autre du corps, l'écart gardé entre les deux pieds, leur hauteur (m). */
const GLISSE = { pas: 0.27, ecart: 0.16, haut: 0.045 };

const Y = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), vP = V(), vN = V(), vC = V(), vR = V(), vS = V();
const q0 = Q(), q1 = Q(), q2 = Q(), q3 = Q(), qY = Q(), qX = Q(), qI = Q();
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4();
const b1 = V(), b2 = V(), b3 = V();

/** La rotation qui mène le repère (u, n) au repère (u2, n2), vecteurs unitaires et perpendiculaires deux à deux. */
function entreReperes(u, n, u2, n2, out) {
  b1.crossVectors(u, n); mA.makeBasis(u, n, b1);
  b2.crossVectors(u2, n2); mB.makeBasis(u2, n2, b2);
  mA.transpose(); mB.multiply(mA);
  return out.setFromRotationMatrix(mB);
}

/**
 * Les jambes d'un joueur. perso : creerPersonnage ; versMonde3 : repère du jeu → monde de three.
 * maj(ctx, dt) après la pose du clip et du buste (matrices du monde à jour) ; ctx :
 *   { W (poids des gestes), loco: { poids par cycle }, phase, vitesse, a: Vector3 (accélération, monde), cap (monde),
 *     geste: { appui(pied) → bool, reste(pied) → s, jeu (rad : ce que le corps peut tourner au-dessus d'un pied posé) } | null,
 *     libre (0 → 1 : la part des jambes tenue par ce module), pousse (0 → 1 : la part d'un départ) et appuiMin (la part du temps
 *     au sol qu'il demande), suite: Vector3 | null (l'arrêt : de combien poser le pied plus loin, monde),
 *     garde: ce qu'écrit rendu/duels.js quand il défend face au porteur | null, saut, balle: { x, y, z } (centre affiché, monde), rayon, contact: { pied, tau, surface, b, d, v } | null,
 *     figure: creerPiedsFigure | null, fig: ce qu'elle lit (le dribble en cours), tend: un réflexe (rendu/reflexes.js) | null,
 *     enjambe: les joueurs couchés tout près (rendu/enjamber.js) | null, arriere: ses hanches courent à reculons (animateur.js, hanches) }.
 */
export function creerJambes(perso) {
  const { os, racine, corps } = perso;
  const bones = perso.rig?.bones;
  if (!os.hips || !os.leftupleg || !os.leftleg || !os.leftfoot || !os.rightupleg || !os.rightleg || !os.rightfoot || !bones) return null;
  const S = corps.scale.x;
  const sol0 = (perso.rig.ground ?? 0) * S;
  // du corps aux hanches : les nœuds dont les rotations s'enchaînent
  const chaine = []; for (let o = os.hips; o && o !== racine; o = o.parent) chaine.unshift(o);

  const pieds = ['left', 'right'].map((cote, i) => {
    const P = bones.get(`${cote}foot`), T = bones.get(`${cote}toebase`);
    const dx = T ? (T.wp.x - P.wp.x) * S : 0, dz = T ? (T.wp.z - P.wp.z) * S : 0.14;
    const eps = Math.atan2(dx, dz), long = Math.hypot(dx, dz); // l'axe du pied (il s'ouvre d'une dizaine de degrés)
    const h = Math.max(0.05, P.wp.y * S - sol0); // la cheville au-dessus de la semelle
    const f = V().set(Math.sin(eps), 0, Math.cos(eps)), l = V().set(Math.cos(eps), 0, -Math.sin(eps));
    const liaison = P.wq.clone(), inv = liaison.clone().invert();
    return {
      i, sg: i === 0 ? 1 : -1, // vers l'extérieur de la jambe : + l pour la gauche, − l pour la droite
      haut: os[`${cote}upleg`], milieu: os[`${cote}leg`], bout: os[`${cote}foot`], orteil: os[`${cote}toebase`] ?? null,
      eps, f, l, h, liaison, inv,
      axeOrteil: l.clone().applyQuaternion(inv),
      orteil0: T ? inv.clone().multiply(T.wq) : null, kO: 0, // l'orteil droit dans l'axe du pied, et la part de l'herbe dans sa pose (0 : celle du clip)
      axeGenou: V().set(0, 0, 1).applyQuaternion(bones.get(`${cote}upleg`).wq.clone().invert()), // l'avant de la cuisse, dans son repère
      talon: -0.48 * long, avant: 1.03 * long, pointe: 1.6 * long,
      // l'état
      sol: true, x: 0, z: 0, lacet: 0, tPose: 0, a0: 0, reste: Q(), lc0: 0, tc0: 0, rho: Q(), // l'appui ; la pose du clip
      dirG: V().copy(f), vif: false, tourne: 0, nA: 0, nT: 1, nOk: false, tA: 0, tK: 0, tT: 1, ec: 0, ecx: 0, ecz: 0, // la direction du genou, à l'image d'avant
      ecarte: V(), part: false, // (31/12 : ce dont le ballon l'écarte, à cette image ; gardé à part de son chemin ou non : rendreEcart)
      eK: 0, eV: 0, eG: 0, eX: 0, eZ: 0, hx: 0, hz: 0, dirN: null, // (son écart de l'autre jambe, l'ouverture de son genou, et de quel côté : ecarterJambes ; hx, hz : cet écart, à cette image)
      cote: false, cx: 0, cz: 0, contour: 0, contourV: 0, long: null, vuC: 0, place: { x: 0, z: 0, vx: 0, vz: 0, vu: 0 }, // (le côté par où il contourne l'autre jambe, et de combien : contourner ; sa place au sol, vue de la hanche : placer)
      kf: 0, fa: 0, fh: 0, ft: 0, fc: 0, fp: 0, hl: 0, // ce qu'il prend du chemin d'une vraie foulée (fouler) ; hl : sa cheville en quittant l'herbe
      u: 1, tAir: 1, duree: 0.2, tMin: 0.13, c0: V(), dL: 0, dT: 0, kR: 1, lv: 0, tv: 0, petit: false, saute: false, pose: 0, rase: false, finVol: null, // le pas en l'air
      A: V(), Qf: Q(), out: V(), qOut: Q(), alpha: 0, alphaV: 0, alphaB: 0, plie: 0, H: V(), K: V(), neuf: true, tSol: 0, prec: V(), vit: 0, vA: V(), vise: V(), viseOk: false, elanOk: false, retard: 0, tard: 0, garde: false, finDans: null, dessus: 0, // la cheville affichée à l'image d'avant, sa vitesse ; où le pas la voulait ; cette vitesse compte-t-elle
      sans: V(), retenu: false, gV: 0, gVu: false, gO: 0, gOv: 0, gR: 0, // le genou retenu (amortirGenou) : la cheville sans lui ; sa vitesse, l'écart, celle de l'écart, le temps pour le rendre
      base: V(), vb: V(), pousse: 0, manque2: 0, wC: 0, cur: V(), cL: 0, cT: 0, cR: 0, off0: V(), oL: 0, oT: 0, oR: 0, offT: 1, apres: 0.13, enTouche: false, kGenou: 0.12, // l'écart vers la balle (toucher)
      fouet: null, fT: 0, fk: 0, fx: 0, fz: 0, fP: V(), // la jambe qui accompagne une passe du tac au tac (d'où elle part)
      jete: false, jId: null, jU: 0, jL: 0, jT: 0, jR: 0, // le pied d'un réflexe (tendre) : en route, lequel, et d'où il est parti
      ex: 0, ez: 0, // sa pose, décalée à côté d'un joueur couché (enjamber)
    };
  });
  const diag = { tenus: [false, false], pas: [0, 0], bassin: 0, ecartBalle: null, contact: 0, semelle: [0, 0] };
  const e = { vB: V(), bal0: V(), balOk: false, bassin: 0, bassinV: 0, monte: 0, monteV: 0, marche: 0, leve: 0, leveV: 0, dx: 0, dz: 0, dxV: 0, dzV: 0, immobile: 0, bouge: false, phase: null, premier: true, dernierPas: 0, figure: false, vol: 0, vitesse: 0, ux: 0, uz: 1, devant: 0, pose0: 0, libre: 1, y0: 0, balle: null, rayon: 0 };
  const outils = { pieds, y0: 0, ballon: null, rayon: 0, bassin: 0, bas, lire, orienter, poseContact, planter, recul, rendreEcart };

  /** (26/12) La vitesse, dans dt, de ce qui va de x (lancé à v) à b (qui avance à vb) : au plus bas ou haut (par s), sans gagner ni perdre plus de a·dt, et sans dépasser b. */
  function vers(x, v, b, vb, a, bas, haut, dt) {
    if (!(dt > 0)) return v;
    const d = b - x - vb * dt, va = Math.min(Math.abs(d) / dt, Math.sqrt(2 * a * Math.abs(d) + (a * dt / 2) ** 2) - a * dt / 2);
    return v + clamp(clamp(vb + Math.sign(d) * va, -bas, haut) - v, -a * dt, a * dt);
  }

  /** L'orientation d'un pied posé : lacet (monde) et tangage (pointe vers le bas : +), à plat sinon. */
  function orienter(P, lacet, tangage, out) {
    qY.setFromAxisAngle(Y, lacet); qX.setFromAxisAngle(P.l, tangage);
    return out.copy(qY).multiply(qX);
  }
  /** Le lacet et le tangage d'une orientation de pied. */
  function lire(P, q, out) {
    v0.copy(P.l).applyQuaternion(q); out.lacet = angle(Math.atan2(-v0.z, v0.x) - P.eps);
    // (le tangage sur un tour complet : en course, le pied qui passe derrière la fesse pointe au-delà de la verticale)
    const a = out.lacet + P.eps; v0.copy(P.f).applyQuaternion(q); out.tangage = Math.atan2(-v0.y, v0.x * Math.sin(a) + v0.z * Math.cos(a));
    return out;
  }
  const L = { lacet: 0, tangage: 0 };
  /** Un point du pied (le long de son axe, au niveau de la semelle), dans le monde, depuis la cheville. */
  const point = (P, s, y, q, out) => out.copy(P.f).multiplyScalar(s).addScaledVector(Y, y).applyQuaternion(q);
  /** La hauteur du point le plus bas de la semelle. */
  function bas(P, A, q) {
    let y = point(P, P.talon, -P.h, q, v0).y;
    const ya = point(P, P.avant, -P.h, q, v0).y;
    // (22/12 : les orteils pliés ne descendent pas sous l'avant du pied ; comptés droits, la cheville montait de 5 cm d'un coup
    // au moment où le pied quittait l'herbe)
    const t = Math.asin(clamp(-v0.copy(P.f).applyQuaternion(q).y, -1, 1)) - 0.9 * P.plie;
    y = Math.min(y, ya, ya - (P.pointe - P.avant) * Math.sin(t) + 0.012 * Math.cos(t));
    v0.copy(P.l).applyQuaternion(q);
    return A.y + y - Math.abs(v0.y) * 0.035;
  }
  /** La cheville d'un pied planté en (x, z), au lacet et au tangage donnés : il roule sur le talon ou sur l'avant. */
  function chevillePosee(P, x, z, lacet, tangage, y0, out) {
    const s = tangage > 0 ? P.avant : P.talon, t = Math.min(tangage, PAS.bascule);
    orienter(P, lacet, 0, q0); point(P, s, -P.h, q0, v1); // le pivot, pied à plat
    out.set(x + v1.x, y0, z + v1.z);
    orienter(P, lacet, t, q0); point(P, s, -P.h, q0, v1);
    out.sub(v1);
    if (tangage > t) {
      // (la fin de la poussée : tout le pied tourne autour de la pointe, restée au sol)
      orienter(P, lacet, 0, q0); point(P, P.pointe, 0, q0, v1); v1.x += x; v1.z += z; v1.y = y0;
      vR.copy(P.l).applyQuaternion(qY.setFromAxisAngle(Y, lacet));
      out.sub(v1).applyAxisAngle(vR, tangage - t).add(v1);
    }
    return out;
  }
  /**
   * (26/12) Jusqu'où lever le talon rapproche la cheville de la hanche H (rad) : loin derrière elle, presque jusqu'à la pointe ; posé devant, ou
   * de côté la pointe dehors, le pied n'y gagne rien (c'est le bassin qui descend). Il montait quand même, puis redescendait, à chaque image.
   */
  function utile(P, H, y0) {
    const a = P.lacet + P.eps, d = (H.x - P.x) * Math.sin(a) + (H.z - P.z) * Math.cos(a) - P.avant, u = Math.atan2(H.y - y0, -d) - Math.atan2(P.h, P.avant);
    return clamp(u, 0, PAS.talonMax) * lisse((u - PAS.utile[0]) / (PAS.utile[1] - PAS.utile[0]));
  }
  /**
   * De combien lever le talon (rad, de lo à hi) pour que la cheville soit à `but` de la hanche H. Quatre moitiés, puis la corde (30/12) :
   * arrêtée à un ou deux degrés près, la recherche rendait des marches de quelques millimètres à la cheville, et le genou d'une jambe
   * presque tendue en montre le triple.
   */
  function talonA(P, H, but, lo, hi, y0) {
    const ecart = (a) => H.distanceTo(chevillePosee(P, P.x, P.z, P.lacet, a, y0, v3)) - but;
    let a = ecart(lo), b = ecart(hi);
    if (a <= 0) return lo; if (b >= 0) return hi;
    for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2, c = ecart(m); if (c > 0) { lo = m; a = c; } else { hi = m; b = c; } }
    return lo + ((hi - lo) * a) / Math.max(1e-9, a - b);
  }
  /** L'endroit du pied qui porte, le long de son axe : le talon à la pose, l'avant dès qu'il est à plat. */
  const porteur = (P, tangage) => P.talon + (P.avant - P.talon) * clamp(1 + tangage / (5 * DEG), 0, 1);
  /**
   * L'orientation d'un pied posé qui verse encore d'une part k de sa pose (P.reste) : il se remet à plat autour du point qui porte,
   * pas autour de la cheville (22/12 : la semelle glissait d'un centimètre à chaque pose). q : en entrée, le pied sans ce reste.
   */
  function verser(P, tangage, k, q, A) {
    if (k < 0.01) return;
    const s = porteur(P, tangage); point(P, s, -P.h, q, v1);
    q.multiply(q0.identity().slerp(P.reste, k)); point(P, s, -P.h, q, v3);
    A.add(v1).sub(v3);
  }
  /** Pose le pied là où il est (sortie du pas) : l'endroit de la semelle à plat qui donne la même cheville. */
  function planter(P, y0) {
    lire(P, P.qOut, L);
    P.lacet = L.lacet; P.a0 = clamp(L.tangage, -40 * DEG, 60 * DEG);
    chevillePosee(P, 0, 0, P.lacet, P.a0, y0, v2);
    orienter(P, P.lacet, P.a0, q1);
    P.reste.copy(q1).invert().multiply(P.qOut);
    verser(P, P.a0, 1, q1, v2);
    P.x = P.out.x - v2.x; P.z = P.out.z - v2.z;
    P.sol = true; P.tPose = 0; P.u = 1; P.petit = false; P.tard = 0;
    P.ecarte.set(0, 0, 0); P.part = false;
  }
  /**
   * (31/12, lot 63) En l'air, ce qui tient un pied hors du ballon (P.ecarte) se garde à part de son chemin (P.part), comme l'écart des deux jambes. Compté
   * dans son élan, il s'ajoutait à chaque image : une passe armée au-dessus de la balle emportait la jambe à hauteur de poitrine. Une touche, une frappe
   * dessinée repartent de là où on voit le pied : l'écart entre alors dans son chemin.
   */
  function rendreEcart(P) { if (P.part) { P.prec.add(P.ecarte); P.ecarte.set(0, 0, 0); P.part = false; } }
  /** L'angle du tibia (rad, + le pied devant le genou) d'une jambe dont la cheville est à x devant la hanche et à h dessous. */
  const tibia = (P, x, h) => { const d = Math.min(Math.hypot(x, h), 0.999 * (P.lc + P.lt)); return Math.atan2(x, h) - Math.acos(clamp((P.lt * P.lt + d * d - P.lc * P.lc) / (2 * P.lt * d), -1, 1)); };
  /**
   * (31/12, lot 66) Le pied en l'air suit le chemin d'une vraie foulée (FOULEE), de là où il a quitté l'herbe à là où il se posera (bP, m devant sa hanche).
   * part : ce qu'il en prend. L'écart avec la capture se garde (fa, fh ; ft : ce dont le tibia tourne, que le pied suit ; fc : où pointe un vrai pied, et fp, ce
   * qu'il en prend) : un geste qui commence le rend peu à peu.
   */
  function fouler(P, part, bP, ctx, dt) {
    P.kf = P.tAir <= dt ? part : P.kf + clamp(part - P.kf, -dt / FOULEE.suit, dt / FOULEE.suit);
    if (part > 0) {
      const F = FOULEE, u = clamp(P.u, 0, 1), v = 1 - u, sT = e.vitesse * Math.max(P.tMin, P.duree), a0 = P.r0.x * e.ux + P.r0.z * e.uz;
      const a = a0 + (bP - a0) * lisse(u) - F.part * sT * u * v ** 4 + F.revient * sT * u ** 5 * v;
      const base = P.hl + (P.h - P.hl) * u, sous = Math.max(F.sous[2], F.sous[0] - F.sous[1] * Math.max(0, e.vitesse - 2) ** 2), haut = P.H.y - e.y0 - ((P.lc + P.lt) / 0.784) * sous + F.genou * ((ctx.genou ?? 1) - 1);
      const y = e.y0 + base + Math.max(0, haut - base) * (u < F.monte ? Math.sin((Math.PI / 2) * (u / F.monte)) : 1 - lisse((u - F.monte) / F.descend));
      const x = (P.out.x - P.H.x) * e.ux + (P.out.z - P.H.z) * e.uz, h = P.H.y - P.out.y;
      const t = tibia(P, a, P.H.y - y), r = clamp((u - 0.4) / 0.55, 0, 1);
      P.fa = a - x; P.fh = y - P.out.y; P.ft = t - tibia(P, x, h);
      P.fc = F.tend * (1 - lisse((u - 0.12) / 0.4)) - F.releve * 4 * r * (1 - r) - t; P.fp = F.pied * lisse(u / F.tient[0]) * (1 - lisse((u - F.tient[1] + 0.2) / 0.2));
    }
    if (P.kf > 0.001) { P.out.x += e.ux * P.fa * P.kf; P.out.z += e.uz * P.fa * P.kf; P.out.y += P.fh * P.kf; }
  }
  /** Le pied quitte le sol : le pas part de la pose tenue, et rejoint celle du clip. */
  function lever(P, duree, petit) {
    P.sol = false; P.u = 0; P.tAir = 0; P.duree = duree; P.petit = petit; P.pose = 0; P.tot = false; P.cote = false; P.contour = 0; P.tard = 0;
    // (22/12) un pied parti en retard dans la foulée ne traverse pas en deux images : il se pose un peu après elle (il faisait 25 cm
    // par image). Le chemin, vu du bassin : d'où il est jusqu'à sa place devant la hanche
    P.tMin = Math.max(PAS.airMin, 0.07 + Math.hypot(P.out.x - P.H.x - e.ux * e.devant, P.out.z - P.H.z - e.uz * e.devant) / (4.6 + 0.4 * e.vitesse));
    P.c0.copy(P.out).sub(P.A); (P.de ??= V()).copy(P.out); (P.r0 ??= V()).copy(P.out).sub(P.H); P.hl = P.out.y - e.y0;
    lire(P, P.qOut, L); P.dL = angle(L.lacet - P.lc0); P.dT = angle(L.tangage - P.tc0); P.t0 = L.tangage;
    e.dernierPas = P.i;
  }

  /** L'orientation d'un pied en l'air : lacet et tangage, et la part kR du pied qui verse dans le clip. */
  function composer(P, lacet, tangage, kR, out) {
    orienter(P, lacet, tangage, out);
    return kR > 0.001 ? out.multiply(q3.identity().slerp(P.rho, kR)) : out;
  }
  /** La jambe en l'air ne se tend jamais d'un coup : au-delà de 90 % de sa longueur, elle s'allonge de moins en moins. */
  function detendre(P, part) {
    v3.copy(P.out).sub(P.H); const D = v3.length(), Lj = P.lc + P.lt, d0 = 0.9 * Lj, m = 0.085 * Lj;
    if (D > d0 && part > 0) { const D2 = d0 + m * (1 - Math.exp(-(D - d0) / m)); P.out.addScaledVector(v3, ((D2 - D) / D) * part); }
  }
  /**
   * (23/12) Et elle ne se replie pas jusqu'à la fesse : sous 56 % de sa longueur, de moins en moins (le genou d'un coureur se plie à
   * 130°, celui de la capture à 153°). Quand la cheville passait contre la hanche, la cuisse sautait devant en une image.
   */
  function replier(P, part) {
    v3.copy(P.out).sub(P.H); const D = v3.length(), Lj = P.lc + P.lt, d1 = 0.56 * Lj, m = 0.16 * Lj;
    if (D < d1 && D > 0.01 && part > 0) P.out.addScaledVector(v3, ((d1 - m + m * Math.exp((D - d1) / m)) / D - 1) * part);
  }

  /**
   * (31/12) Un coureur ne se pose pas la jambe raide. Une fois sur cinq en plein sprint, le pied arrivait à sa place avant le corps, le genou à 175° ; dès
   * qu'il touchait l'herbe, le genou se pliait de 20 à 30° en une image (dans les captures de vrais coureurs : 6 à 7°, 17 au plus), et il claquait. La jambe
   * ralentit avant d'être droite (PAS.arrive : au-delà de quelle part de sa longueur, sur combien ; à partir d'où dans le pas, sur combien), et ce qui manque se
   * prend à la même hauteur : c'est sa place qui se rapproche du corps, le pied n'arrive ni plus tard, ni en l'air.
   */
  const finDuPas = (P) => lisse((P.u - PAS.arrive[2]) / PAS.arrive[3]) * (1 - P.wC) * lisse((e.vitesse - 1.6) / 0.9) * (1 - e.marche);
  function arriver(P, part) {
    if (!(part > 0)) return;
    v3.copy(P.out).sub(P.H);
    const Lj = P.lc + P.lt, D = v3.length(), d0 = PAS.arrive[0] * Lj, m = PAS.arrive[1] * Lj; if (D <= d0) return;
    const D2 = D + (d0 + m * (1 - Math.exp(-(D - d0) / m)) - D) * part, l = Math.hypot(v3.x, v3.z), l2 = Math.sqrt(Math.max(0, D2 * D2 - v3.y * v3.y));
    if (l > 0.05 && l2 > 0.5 * l) { const k = l2 / l - 1; P.out.x += v3.x * k; P.out.z += v3.z * k; } else P.out.addScaledVector(v3, D2 / D - 1); // (le pied presque sous la hanche : le long de la jambe)
  }

  /**
   * (22/12) Un pied en l'air a de l'élan : il suit le trajet voulu (P.out) sans jamais changer de vitesse de plus de `a` m/s² ;
   * tant que le trajet reste humain, il y est exactement. Un pas qui change d'avis (un appui pressé, une balle qui arrive, un geste
   * qui commence) ne le téléporte plus : il y va, en freinant à temps pour ne pas dépasser.
   */
  function suivre(P, dt, a, y0) {
    if (!(dt > 0)) return;
    vS.copy(P.out); // la visée
    if (P.viseOk) {
      v1.copy(vS).sub(P.vise).multiplyScalar(1 / dt); // sa vitesse
      v2.copy(vS).sub(P.prec).addScaledVector(v1, -dt); // l'écart, si le pied suivait déjà cette vitesse
      const e = v2.length();
      if (e > 1e-6) v1.addScaledVector(v2, Math.min(1 / dt, Math.sqrt(1.2 * a * e) / e));
      v1.sub(P.vA); const l = v1.length(), m = a * dt;
      if (l > m) v1.multiplyScalar(m / l);
      P.out.copy(P.prec).addScaledVector(v1.add(P.vA), dt);
      // (il freine avant de se poser : au ras de l'herbe, il n'avance presque plus ; il s'arrêtait net, lancé à 12 m/s)
      if (P.u > 0.82 && !P.enTouche && v1.y < 0.5) {
        const h = Math.max(0, bas(P, P.out, P.qOut) - y0), vh = Math.hypot(v1.x, v1.z), lim = 4 + 150 * h;
        if (vh > lim) { P.out.x = P.prec.x + v1.x * dt * (lim / vh); P.out.z = P.prec.z + v1.z * dt * (lim / vh); if (h < 0.02) P.rase = true; }
      }
    } else if (P.elanOk) {
      // (26/12) il quitte l'herbe, ou la fiche d'un geste : l'élan qu'il a déjà compte. Sa première image en l'air n'avait pas de limite.
      v1.copy(vS).sub(P.prec).multiplyScalar(1 / dt).sub(P.vA); const l = v1.length(), m = a * dt;
      if (l > m) P.out.copy(P.prec).addScaledVector(v1.multiplyScalar(m / l).add(P.vA), dt);
    }
    P.vise.copy(vS); P.viseOk = P.elanOk = true;
  }

  /**
   * (26/12, Bola : « regarde un peu tout ce qui est fait par naturel dans le jeu ») En l'air, le genou ne change pas de vitesse d'un
   * coup. Un pas sur vingt, la jambe se pliait de 25° en une image quand le pied quittait l'herbe : presque tendue, deux centimètres de
   * moins de la hanche à la cheville suffisent. Ce qui dépasse PAS.genouElan devient un écart, rendu en PAS.genouRend par la même courbe
   * que le reste du corps (rendu/amorti.js), et plus rien quand le pied se repose. Rend la longueur de la jambe ; P.sans : la cheville
   * telle qu'elle serait, que le pas continue de lire.
   */
  function amortirGenou(P, H, nv, g, D, suite, dt) {
    P.retenu = false;
    if (!suite) { P.gVu = false; P.gO = P.gOv = P.gR = 0; return D; }
    const lim = PAS.genouElan * dt, a = P.genouV - P.gV;
    if (P.gVu && !P.sol && !P.vif && !P.poleOk && e.libre >= 1 && Math.abs(a) > lim) { P.gOv -= a - Math.sign(a) * lim; P.gR = PAS.genouRend; }
    P.gV = P.genouV; P.gVu = true;
    P.gR = Math.min(P.gR, P.sol ? 0 : P.vif ? 0.05 : Math.max(0, 1 - P.u) * Math.max(P.tMin, P.duree));
    if (dt >= P.gR - 1e-6) { P.gO = P.gOv = P.gR = 0; return D; }
    const r = P.gR, u = dt / r, n = 1 - u, o = P.gO, v = P.gOv, lc = P.lc, lt = P.lt;
    P.gO = (1 + 2 * u) * n * n * o + u * n * n * r * v; P.gOv = (-6 * u * n / r) * o + n * (1 - 3 * u) * v; P.gR = r - dt;
    let D2 = Math.sqrt(lc * lc + lt * lt - 2 * lc * lt * Math.cos(clamp(g + P.gO, 0.55, Math.PI - 0.06)));
    P.sans.copy(H).addScaledVector(nv, D); P.retenu = true;
    // (jamais la semelle sous l'herbe, ni au ras du sol quand le pied passe : aussi haut que le pas le voulait, jusqu'à PAS.passe ;
    // bas() se sert de v0, la jambe aussi)
    vS.copy(v0);
    const garde = Math.max(0.004, Math.min(PAS.passe, bas(P, P.sans, P.qOut) - e.y0) * lisse(P.u / 0.2)), sous = e.y0 + garde - bas(P, vC.copy(H).addScaledVector(nv, D2), P.qOut);
    v0.copy(vS);
    if (sous > 0 && nv.y < -0.2) D2 = Math.max(D, D2 + sous / nv.y);
    P.gO = Math.acos(clamp((lc * lc + lt * lt - D2 * D2) / (2 * lc * lt), -1, 1)) - g;
    return D2;
  }

  /** (26/12) De combien ce pied, la cheville en A, serait dans la balle (m ; 0 : il n'y est pas). */
  function dansLaBalle(P, A) {
    const c = e.balle; if (!c || c.y > 1.2) return 0;
    b1.copy(c).sub(A); if (b1.x * b1.x + b1.z * b1.z > 0.5) return 0;
    b1.applyQuaternion(q0.copy(P.qOut).conjugate());
    return Math.max(0, e.rayon - 0.006 - peauPres(b1.dot(P.f), b1.y, b1.dot(P.l) * P.sg, b1));
  }
  /**
   * (26/12) En l'air, la cuisse ne tourne pas plus vite que PAS.cuisse. Un crochet lancé en pleine course ramenait sa jambe de derrière
   * lui à devant lui en trois images, 51° de cuisse dans la seule deuxième. Le tibia rattrape ce qu'elle a de retard, sans que le genou
   * s'ouvre à l'envers, ni que la semelle passe sous l'herbe ou dans la balle. Change nv et p2, rend la longueur de la jambe.
   */
  function retenirCuisse(P, H, nv, p2, D, dt, vite) {
    const lc = P.lc, lt = P.lt, cA = clamp((lc * lc + D * D - lt * lt) / (2 * lc * D), -1, 1), sA = Math.sqrt(1 - cA * cA);
    const d = vP.copy(nv).multiplyScalar(cA).addScaledVector(p2, sA), an = Math.acos(clamp(d.dot(P.cuisseD), -1, 1)), m = vite * dt;
    if (!(an > m)) return D;
    vS.copy(v0); // (bas() se sert de v0, la jambe aussi)
    const axe = vN.crossVectors(P.cuisseD, d).normalize(), plie = b3.crossVectors(p2, nv), but = b2.copy(H).addScaledVector(nv, D), A = vC;
    for (let i = 0; i < 4; i++) {
      d.copy(P.cuisseD).applyAxisAngle(axe, m + ((an - m) * i) / 3);
      const t = A.copy(but).sub(H).addScaledVector(d, -lc).normalize();
      if (b1.crossVectors(d, t).dot(plie) < 0.06) t.copy(d).applyAxisAngle(plie, 0.06);
      t.multiplyScalar(lt).addScaledVector(d, lc).add(H);
      if (bas(P, A, P.qOut) > e.y0 + 0.003 && dansLaBalle(P, A) <= 0) break;
    }
    v0.copy(vS);
    nv.copy(A).sub(H); const D2 = nv.length(); nv.multiplyScalar(1 / D2);
    d.addScaledVector(nv, -d.dot(nv)); if (d.lengthSq() > 1e-8) p2.copy(d).normalize();
    // (31/12, lot 63) l'angle du pas, sans l'écart d'amortirGenou : il était compté deux fois dès l'image suivante, et la jambe partait en l'air en six images
    if (!P.retenu) P.genou = Math.acos(clamp((lc * lc + lt * lt - D2 * D2) / (2 * lc * lt), -1, 1));
    return D2;
  }

  /**
   * (22/12) Un pas de la garde (ctx.garde, rendu/duels.js) : d'où le pied a quitté l'herbe à là où le corps l'attendra quand il se
   * posera, au ras du sol ; jamais plus près de l'autre pied que GLISSE.ecart, donc jamais croisé. P.out : le pas, mêlé à celui de la course.
   */
  function pasGlisse(P, Ga, ctx, y0, u) {
    if (!P.de) return;
    const i = P.i, c = i ? -1 : 1, O = pieds[1 - i], sf = Math.sin(ctx.cap), cf = Math.cos(ctx.cap), x0 = racine.matrixWorld.elements[12], z0 = racine.matrixWorld.elements[14];
    const t = (1 - u) * Math.max(P.tMin, P.duree);
    Ga.va(t); const al = Ga.ol, af = Ga.of;
    Ga.va(t + 0.5 * Ga.porte[i]);
    let l = c * (Ga.large + Ga.appui[i]) + al + clamp(Ga.ol - al, -GLISSE.pas, GLISSE.pas);
    const f = Ga.etage[i] + af + clamp(Ga.of - af, -GLISSE.pas, GLISSE.pas);
    const ol = O.sol ? (O.out.x - x0) * cf - (O.out.z - z0) * sf : O.butL ?? -c * Ga.large;
    l = c * Math.max(c * l, c * ol + GLISSE.ecart); P.butL = l;
    const x = x0 + f * sf + l * cf, z = z0 + f * cf - l * sf, S = lisse(u);
    v1.set(P.de.x + (x - P.de.x) * S, y0 + P.h + 0.012, P.de.z + (z - P.de.z) * S);
    v1.y += (P.de.y - y0 - P.h) * (1 - lisse(u / 0.5)) + GLISSE.haut * 4 * u * (1 - u) * Math.min(1, Math.hypot(x - P.de.x, z - P.de.z) / 0.35);
    P.out.lerp(v1, Ga.k);
  }

  /**
   * (23/12) Le pied d'un réflexe (ctx.tend, rendu/reflexes.js) : d'où il a quitté l'herbe à là où la balle vient de passer, au ras du sol,
   * ouvert ; la jambe trop courte, il s'arrête en chemin. Puis il se pose là.
   */
  function tendre(P, Td, ctx, y0, dt) {
    P.tAir += dt;
    const S = lisse(P.u / 0.97), D = Td.pose, hs = Td.v.y * (1 - D);
    P.out.x = P.de.x + (Td.v.x - P.de.x) * S; P.out.z = P.de.z + (Td.v.z - P.de.z) * S;
    P.out.y = P.de.y + (y0 + P.h + hs - P.de.y) * S + 0.035 * 4 * S * (1 - S);
    const vy = P.H.y - P.out.y, lm = Math.sqrt(Math.max(0.01, ((P.lc + P.lt) * 0.982) ** 2 - vy * vy)), l = Math.hypot(P.out.x - P.H.x, P.out.z - P.H.z);
    if (l > lm) { P.out.x = P.H.x + ((P.out.x - P.H.x) * lm) / l; P.out.z = P.H.z + ((P.out.z - P.H.z) * lm) / l; }
    P.lv = angle(P.jL + angle(ctx.cap + Td.lacet - P.jL) * S); P.tv = P.jT + (Td.tangage * (1 - D) - P.jT) * S; P.kR = P.jR * (1 - S);
    composer(P, P.lv, P.tv, P.kR, P.qOut);
    const b = bas(P, P.out, P.qOut) - y0, g = 0.014 * (1 - D);
    if (b < g) P.out.y += g - b; else if (D > 0) P.out.y -= (b - g) * D;
    P.rase = false; P.plie *= Math.exp(-dt / 0.05); P.alpha = 0;
  }

  /** (23/12) Un joueur couché là où ce pied allait se poser, en (x, z) : il se posera à côté (rendu/enjamber.js) ; l'écart vient à 4 m/s, jamais d'un coup. */
  function aCote(P, En, x, z, dt) {
    const E = En?.sortie(x, z, e.ux, e.uz), dx = (E?.x ?? 0) - P.ex, dz = (E?.z ?? 0) - P.ez, d = Math.hypot(dx, dz), k = d > 4 * dt ? (4 * dt) / d : 1;
    P.ex += dx * k; P.ez += dz * k;
  }
  /** … et en chemin, la hauteur où passe ce pied : au-dessus du corps, du talon à la pointe, là où il est et là où il sera dans 0,05 s. */
  function auDessus(P, En, lacet) {
    const s = Math.sin(lacet + P.eps), c = Math.cos(lacet + P.eps); let h = 0;
    for (let q = 0; q < 2; q++) { const x = P.out.x + P.vA.x * 0.05 * q, z = P.out.z + P.vA.z * 0.05 * q; for (const l of [P.talon, 0.3 * P.avant, P.pointe]) h = Math.max(h, En.dessus(x + s * l, z + c * l)); }
    return h;
  }

  /**
   * (25/12, Bola : « regarde tout ce qui ne fait pas naturel ») Un demi-tour ou un arrêt : le bassin ne descend que de ce que sa vitesse
   * demande (elan.js, profondeur), et le poids reste entre les deux pieds. La capture le posait sur un seul, l'autre jambe tendue 70 cm
   * derrière : assis à 50 cm du sol pour se retourner en trottant. Le pied de derrière lève le talon pour suivre.
   */
  function recentrer(ctx, y0, dt) {
    let leve = 0, dx = 0, dz = 0;
    if (ctx.leve > 0 && !ctx.saut) {
      const Z = PAS.loin, h = (pieds[0].H.y + pieds[1].H.y) / 2 - y0, bas = Math.max(...pieds.map((P) => (P.lc + P.lt) * PAS.tendue + P.h)) - h;
      leve = Math.max(0, bas - profondeur(bas, ctx.lance)) * ctx.leve;
      for (const P of pieds) if (P.sol) {
        const x = P.out.x - P.H.x, z = P.out.z - P.H.z, l = Math.hypot(x, z), k = l > Z.libre ? (Z.part * (l - Z.libre) * ctx.leve) / l : 0;
        dx += x * k; dz += z * k;
      }
      const d = Math.hypot(dx, dz); if (d > Z.max) { dx *= Z.max / d; dz *= Z.max / d; }
      for (const P of pieds) {
        P.permet = 9;
        if (!P.sol) continue;
        // (ce que sa jambe permet : devant, le pied à plat ; derrière, le talon levé)
        const devant = P.alpha < 20 * DEG && (P.out.x - P.H.x) * ctx.dir.x + (P.out.z - P.H.z) * ctx.dir.z > 0.05;
        chevillePosee(P, P.x, P.z, P.lacet, devant ? P.alpha : Math.min(utile(P, P.H, y0), Math.max(P.alpha, Z.talon)), y0, v3);
        const L = (P.lc + P.lt) * PAS.tendue + 0.035, x = v3.x - P.H.x - e.dx, z = v3.z - P.H.z - e.dz;
        P.permet = Math.max(0, Math.sqrt(Math.max(0, L * L - x * x - z * z)) - (P.H.y - v3.y));
      }
      // (le pied resté trop loin derrière quitte l'herbe et suit, d'un petit pas : l'autre porte ; il tenait le bassin par terre)
      const [a, b] = pieds, P = a.permet < b.permet ? a : b, O = pieds[1 - P.i];
      if (P.sol && O.sol && P.tPose > 0.05 && O.tPose > 0.03 && P.permet < leve - Z.tolere && !P.veutTouche) {
        P.traine = clamp(Math.hypot(P.A.x - P.out.x, P.A.z - P.out.z) / Z.va, 0.11, 0.21); lever(P, P.traine, true); P.permet = 9;
      }
      leve = Math.min(leve, a.permet, b.permet);
      // (et un pied en l'air ne va pas se poser plus loin de la hanche que ne le demande sa vitesse)
      const pas = Z.pas[0] + Z.pas[1] * ctx.lance;
      for (const Q of pieds) if (!Q.sol) {
        const x = Q.A.x - Q.H.x - e.dx, z = Q.A.z - Q.H.z - e.dz, l = Math.hypot(x, z);
        if (l > pas) { const k = (pas / l - 1) * ctx.leve; Q.A.x += x * k; Q.A.z += z * k; }
      }
    }
    if (ctx.saut) { e.leve = e.leveV = e.dx = e.dz = e.dxV = e.dzV = 0; return; }
    e.leveV = vers(e.leve, e.leveV, leve, 0, PAS.loin.elan, 1.6, 2.6, dt); e.leve += e.leveV * dt;
    const w = 34, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { e.dxV += (w * w * (dx - e.dx) - 2 * w * e.dxV) * h; e.dx += e.dxV * h; e.dzV += (w * w * (dz - e.dz) - 2 * w * e.dzV) * h; e.dz += e.dzV * h; }
    if (e.leve < 1e-4 && Math.abs(e.dx) + Math.abs(e.dz) < 1e-3) return;
    for (const P of pieds) for (const q of [P.H, P.K, P.A0]) { q.x += e.dx; q.y += e.leve; q.z += e.dz; }
    corps.position.add(v4.set(e.dx, e.leve, e.dz).applyQuaternion(racine.getWorldQuaternion(q2).invert()));
  }

  /** La longueur d'une jambe pliée de `g` au genou (rad). */
  const pliee = (P, g) => Math.sqrt(P.lc * P.lc + P.lt * P.lt + 2 * P.lc * P.lt * Math.cos(g));
  /**
   * (26/12) Le marcheur (MARCHEUR) : le bassin monte de ce que permettent ses jambes, celle qui porte presque tendue ; celle qui va se poser le
   * retient déjà, un peu avant.
   */
  function dresser(ctx, y0, dt) {
    const M = MARCHEUR, s = ctx.vitesse, k = ctx.saut ? 0 : (ctx.droit ?? 0) * lisse((s - M.de[0]) / (M.de[1] - M.de[0])) * (1 - lisse((s - M.a[0]) / (M.a[1] - M.a[0])));
    e.marche = k;
    let monte = 0;
    if (k > 0.01) {
      monte = M.max;
      for (const P of pieds) {
        const L = pliee(P, M.genou);
        if (P.sol) {
          const O = pieds[1 - P.i], derriere = (P.H.x - P.out.x) * ctx.dir.x + (P.H.z - P.out.z) * ctx.dir.z;
          chevillePosee(P, P.x, P.z, P.lacet, (M.talon[0] + (M.talon[1] - M.talon[0]) * (O.sol ? lisse(O.tPose / M.lache) : 0)) * lisse((derriere - M.roule[0]) / (M.roule[1] - M.roule[0])), y0, v3);
          const x = v3.x - P.H.x, z = v3.z - P.H.z;
          monte = Math.min(monte, v3.y + Math.sqrt(Math.max(0, L * L - x * x - z * z)) - P.H.y);
        } else {
          const d = devantPose(s, 0);
          monte = Math.min(monte, y0 + P.h + 0.01 + Math.sqrt(Math.max(0, L * L - d * d)) - P.H.y + 0.07 * lisse((1 - P.u) / 0.6));
        }
      }
      monte = Math.max(M.min, monte) * k;
    }
    const w = M.ressort, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    if (ctx.saut) { e.monte = monte; e.monteV = 0; } else for (let i = 0; i < n; i++) { e.monteV += (w * w * (monte - e.monte) - 2 * w * e.monteV) * h; e.monte += e.monteV * h; }
    const haut = e.monte * ctx.libre; if (Math.abs(haut) < 1e-4) return; // (le corps rendu au clip, au sol ou en l'air : plus rien)
    for (const P of pieds) { P.H.y += haut; P.K.y += haut; P.A0.y += haut; }
    corps.position.y += haut;
  }

  let image = 0; // (combien d'images ce corps a posées : ce qui n'a pas servi à la précédente repart de rien)
  /**
   * (31/12, lot 64) La vitesse de la balle qu'on voit, d'une image à l'autre (rien si elle a changé de place d'un coup), et pour chaque pied :
   * est-ce qu'elle lui passe trop vite dessus (FILE) pour qu'il s'en écarte ? Une frappe qui traverse, une interception manquée : oui, et ça le
   * reste 0,12 s, tant qu'elle va encore vite ; un pied parti du même côté qu'elle ne la rattrape pas d'un bond.
   */
  function voirFiler(ctx, dt) {
    const ici = ctx.balle && ctx.rayon > 0; e.vB.set(0, 0, 0);
    if (ici && e.balOk && dt > 0.002 && !ctx.saut) { e.vB.copy(ctx.balle).sub(e.bal0).multiplyScalar(1 / dt); if (e.vB.length() > 45) e.vB.set(0, 0, 0); }
    if (ici) e.bal0.copy(ctx.balle);
    e.balOk = !!ici;
    const v = e.vB.length();
    for (const P of pieds) P.file = v > FILE && v3.copy(e.vB).sub(P.vA).length() > FILE ? 0.12 : v > 0.6 * FILE || v === 0 ? Math.max(0, (P.file ?? 0) - dt) : 0;
  }
  function maj(ctx, dt) {
    image++;
    const y0 = e.y0 = racine.matrixWorld.elements[13];
    voirFiler(ctx, dt);
    // ── 1. la pose du clip : hanche, genou, cheville, orientation du pied ──
    racine.getWorldQuaternion(q2);
    for (const o of chaine) q2.multiply(o.quaternion);
    const qHanches = ctx.qH ??= Q(); qHanches.copy(q2);
    for (const P of pieds) {
      P.H.setFromMatrixPosition(P.haut.matrixWorld); P.K.setFromMatrixPosition(P.milieu.matrixWorld); P.A.setFromMatrixPosition(P.bout.matrixWorld);
      P.qCuisse ??= Q(); P.qTibia ??= Q();
      P.qCuisse.copy(qHanches).multiply(P.haut.quaternion);
      P.qTibia.copy(P.qCuisse).multiply(P.milieu.quaternion);
      P.Qf.copy(P.qTibia).multiply(P.bout.quaternion).multiply(P.inv);
      P.lc = P.H.distanceTo(P.K); P.lt = P.K.distanceTo(P.A);
      (P.A0 ??= V()).copy(P.A); // (la cheville telle que l'os la porte : la jambe se tourne à partir d'elle ; P.A, la place voulue, peut être récrite)
      // l'orientation du pied dans le clip : lacet, tangage, et ce qui reste (le pied qui verse d'un côté)
      lire(P, P.Qf, L); P.lc0 = L.lacet; P.tc0 = L.tangage;
      orienter(P, P.lc0, P.tc0, q0); P.rho.copy(q0.invert()).multiply(P.Qf);
    }
    // (22/12) arrêté, il charge sa frappe (ctx.arme : { pied, k }) : ce pied attend une trentaine de centimètres derrière sa hanche,
    // sur l'avant, le talon levé, prêt à partir
    const Ar = ctx.arme ?? null;
    if (Ar) {
      const P = pieds[Ar.pied], c = P.i ? -1 : 1, sf = Math.sin(ctx.cap), cf = Math.cos(ctx.cap);
      P.A.x += (P.H.x - ARME.derriere * sf + c * ARME.cote * cf - P.A.x) * Ar.k; P.A.z += (P.H.z - ARME.derriere * cf - c * ARME.cote * sf - P.A.z) * Ar.k;
      P.lc0 = angle(P.lc0 + c * 9 * DEG * Ar.k); P.tc0 += (ARME.talon - P.tc0) * Ar.k;
    }
    recentrer(ctx, y0, dt);
    dresser(ctx, y0, dt);
    // (22/12) en garde (ctx.garde, rendu/duels.js) : la place de chaque pied est écrite, autour du corps ; posé, il recule sous lui à la
    // vitesse de la course ; en l'air, il revient vers où le corps va
    const Ga = ctx.garde ?? null, At = ctx.attente && !(Ga && Ga.k > 0.3) && !Ar ? ctx.attente : null, tendue = PAS.tendue + (At && !e.bouge ? (At.tendue - PAS.tendue) * At.k : (MARCHEUR.tendue - PAS.tendue) * e.marche);
    if (Ga) {
      const sf = Math.sin(ctx.cap), cf = Math.cos(ctx.cap), x0 = racine.matrixWorld.elements[12], z0 = racine.matrixWorld.elements[14];
      for (const P of pieds) {
        const i = P.i, c = i ? -1 : 1, D = Ga.D[i], x = mod1(ctx.phase - (i ? Ga.r : 0)), u = (x - D) / (1 - D);
        const xs = u < 0 ? 0.5 - x / D : u * u * (3 - 2 * u) - 0.5 - (0.5 * (1 - D) * u * (1 - u) * (1 - 2 * u)) / D;
        const l = c * Ga.large + Ga.dl * Ga.pas[i] * xs, f = Ga.etage[i] + Ga.df * Ga.pas[i] * xs;
        P.A.x += (x0 + f * sf + l * cf - P.A.x) * Ga.k; P.A.z += (z0 + f * cf - l * sf - P.A.z) * Ga.k;
        P.A.y += (y0 + P.h + 0.03 + (u > 0 ? 0.05 * Math.sin(Math.PI * u) * Math.min(1, Ga.pas[i] / 0.2) : 0) - P.A.y) * Ga.k;
        P.lc0 = angle(P.lc0 + angle(ctx.cap + Ga.lacet[i] - P.lc0) * Ga.k); P.tc0 += (Ga.talon - P.tc0) * Ga.k; P.rho.slerp(qI, Ga.k);
      }
    }
    // (23/12) à l'arrêt, quelqu'un couché dans ses pieds : leurs places se décalent
    const En = ctx.enjambe ?? null;
    if (En || pieds[0].ex || pieds[0].ez || pieds[1].ex || pieds[1].ez) for (const P of pieds) {
      if (!e.bouge || !En) aCote(P, En, P.A.x, P.A.z, dt);
      if (!e.bouge) { P.A.x += P.ex; P.A.z += P.ez; }
    }
    // ── 2. qui commande les appuis : la foulée, le geste, ou l'arrêt ──
    const s = ctx.vitesse;
    const ux = ctx.dir.x, uz = ctx.dir.z;
    // (29/12) l'équilibre (elan.js) : où ses pieds doivent être, vus de ses hanches, pour l'accélération qu'il a ; le long de sa course, puis de côté
    const EQ = EQUILIBRE, hg = EQ.haut / 9.81, kE = ctx.suite ? 0 : ctx.eqK * lisse((s - 0.3) / 0.7), eP = ctx.eq.x * ux + ctx.eq.z * uz;
    const dP = kE * clamp(-hg * eP * (eP > 0 ? EQ.pose.pousse : EQ.pose.frein), -EQ.max.pousse, EQ.max.frein);
    let dLx = -hg * EQ.pose.cote * kE * (ctx.eq.x - ux * eP), dLz = -hg * EQ.pose.cote * kE * (ctx.eq.z - uz * eP);
    { const l = Math.hypot(dLx, dLz); if (l > EQ.max.cote) { dLx *= EQ.max.cote / l; dLz *= EQ.max.cote / l; } }
    e.vitesse = s; e.ux = ux; e.uz = uz; e.pose0 = devantPose(s, 0); e.devant = e.pose0 + dP;
    const part = !e.bouge && s > PAS.marche;
    if (part || (e.bouge && s < PAS.arret)) e.bouge = !e.bouge;
    e.immobile = e.bouge ? 0 : e.immobile + dt;
    const FG = ctx.figure ?? null, G = !FG && ctx.W > 0.5 ? ctx.geste : null, Td = !FG && !G && !ctx.contact && ctx.tend?.va ? ctx.tend : null;
    let g = 0, d = 0, rC = 0, rS = 0, w = 0;
    for (const n in ctx.loco) {
      const p = ctx.loco[n]; if (!(p > 0.001)) continue;
      const c = appuisCycle(n); if (!c || n === 'idle') continue;
      g += p * c.g; d += p * c.d; rC += p * Math.cos(2 * Math.PI * c.r); rS += p * Math.sin(2 * Math.PI * c.r); w += p;
    }
    if (w > 0) { g /= w; d /= w; } else { g = d = 0.4; rC = -1; rS = 0; }
    { const m = partAuSol(s); g = Math.max(g, m); d = Math.max(d, m); }
    // (22/12) au départ, le pied qui pousse reste au sol plus longtemps que dans une course lancée
    if (ctx.pousse > 0) { const m = ctx.appuiMin; g += (Math.max(g, m) - g) * ctx.pousse; d += (Math.max(d, m) - d) * ctx.pousse; }
    const r = mod1(Math.atan2(rS, rC) / (2 * Math.PI)) * (Ga ? 1 - Ga.k : 1) + (Ga ? Ga.r * Ga.k : 0);
    if (Ga) { g += (Ga.D[0] - g) * Ga.k; d += (Ga.D[1] - d) * Ga.k; }
    const phase = ctx.phase;
    let dPhase = e.phase == null ? 0 : phase - e.phase; if (dPhase < -1) dPhase += 2; if (dPhase < 0 || dPhase > 0.5) dPhase = 0;
    e.phase = phase;
    const C = ctx.contact;
    if (ctx.saut || e.premier || ctx.libre <= 0) {
      // (la racine a sauté, ou le corps est au sol, en glissade, en fête : les pieds suivent le clip, prêts à reprendre)
      for (const P of pieds) { P.out.copy(P.A); P.qOut.copy(P.Qf); P.alpha = 0; planter(P, y0); P.reste.identity(); P.a0 = clamp(P.tc0, -40 * DEG, 60 * DEG); P.saute = false; P.tSol = 1; }
      for (const P of pieds) { P.genou = null; P.qBout = P.qOrteil = null; P.jete = false; P.garde = false; P.tard = 0; }
      e.premier = false; e.bassin = 0; e.bassinV = 0;
      if (ctx.libre <= 0) { diag.tenus[0] = diag.tenus[1] = false; diag.bassin = 0; diag.contact = 0; return; }
    }
    const autre = (P) => pieds[1 - P.i];
    // (22/12) la fiche vient de finir : le pied qu'elle laisse en l'air finit son pas dans la foulée
    // (et celui qu'un geste laisse en l'air : un demi-tour, une frappe ; il se posait là où il était, derrière le corps qui repart)
    if ((e.figure && !FG) || (e.capture && !G && !FG)) for (const P of pieds) {
      P.saute = false; if (!P.sol) lever(P, 0.24, false);
      if (!P.sol && e.figure && P.finVol != null) P.tMin = Math.min(P.tMin, Math.max(0.045, P.finVol)); // (il allait se poser : le même pas, au même instant)
    }
    e.figure = !!FG; e.capture = !!G;
    // (31/12, lot 63) une fiche commence ou finit : ce dont la balle écartait un pied posé reste sa place, il ne glisse pas
    for (const P of pieds) {
      if (ctx.saut) { P.ecarte.set(0, 0, 0); P.part = false; }
      else if (P.sol && !!P.part !== !!FG) { P.x += P.ecarte.x; P.z += P.ecarte.z; P.ecarte.set(0, 0, 0); P.part = !!FG; P.tK = 0; }
    }
    // (22/12) il démarre : le pied que la foulée tient déjà en l'air se lève à cette image, pas au tour d'après (il restait planté
    // jusqu'à 0,3 s, le corps partait comme une planche) ; un seul : l'autre pousse
    if (part) {
      const xg = mod1(phase), xd = mod1(phase - r), lg = xg >= g && Math.abs(xg - 0.5) <= (xd >= d ? Math.abs(xd - 0.5) : 9);
      pieds[0].saute = !lg; pieds[1].saute = lg || xd < d;
    }
    // (22/12) un pied encore en hauteur redescend d'abord (l'écart d'un contact s'efface en moins d'un dixième de seconde) ; il se
    // plantait d'un coup, de 30 cm de haut
    const enHaut = (P) => {
      if (diag.semelle[P.i] < 0.025) return false;
      if (P.fouet && P.fk > 0.7 && P.fT < P.fouet.tient + 0.6 * P.fouet.rend) { P.u = Math.min(P.u, 0.98); return true; } // (la jambe accompagne encore la balle)
      if (P.enTouche || P.offT < P.apres) P.apres = P.enTouche ? 0.09 : Math.max(P.offT + dt, Math.min(P.apres, 0.09));
      P.u = Math.min(P.u, 0.98);
      return true;
    };
    suivreLigne(ctx, ux, uz, s, dt);
    Li.x += dLx; Li.z += dLz; // (29/12 : dans un virage, la ligne de ses appuis passe au dehors)
    // (29/12) au freinage, le pied ne reste pas derrière lui : il ne pousserait que vers l'avant
    e.court = 0;
    const kF = e.frein = Ga || FG || G ? 0 : kE * lisse((-eP - EQ.debut[0]) / (EQ.debut[1] - EQ.debut[0])), volS = volMax(s) + EQ.vol * kF;
    if (kE > 0 && eP < -0.5 && !Ga && dPhase > 1e-5 && dt > 0) { const long = (s * dt) / dPhase; e.court = Math.min(EQ.tot * Math.min(g, d), (kE * EQ.quitte * hg * -eP) / Math.max(0.3, long)); g -= e.court; d -= e.court; }
    pieds[0].finDans = pieds[1].finDans = null; pieds[0].dessus = pieds[1].dessus = 0;
    if (FG) { for (const P of pieds) P.jete = false; outils.y0 = y0; outils.ballon = ctx.balle; outils.rayon = ctx.rayon; outils.bassin = e.bassin; FG.maj(ctx.fig, outils, dt); for (const P of pieds) P.finVol = FG.vol(P.i); }
    else for (const P of pieds) {
      const x = mod1(phase - (P.i ? r : 0)), appui = P.i ? d : g;
      P.xPhase = x; P.tSol = P.sol ? P.tSol + dt : 0;
      const touche = !!C && C.pied === P.i && C.tau > -0.012 && C.tau < C.avant;
      P.veutTouche = touche;
      // (23/12) un réflexe : ce pied se jette vers la balle qui passe ; l'autre se pose s'il était en l'air, et ne bouge plus, il porte tout,
      // jusqu'à ce que la hanche soit loin devant lui (en course, il suit sa foulée)
      if (Td && P.jId !== Td.id && (P.i === Td.i || !Td.pas)) {
        if (P.i !== Td.i) {
          if (!P.sol) { P.u += dt / 0.075; if (P.u >= 0.999 && !enHaut(P)) { planter(P, y0); P.saute = true; } }
          else if (s > 0.6 && (P.H.x - P.out.x) * ux + (P.H.z - P.out.z) * uz > REFLEXE_LACHE) { P.jId = Td.id; lever(P, 0.28, false); }
          continue;
        }
        if (!P.jete && (!P.sol || Td.pas || autre(P).sol)) { P.jR = P.sol ? 0 : P.kR; lever(P, PAS.airMax, false); P.jete = true; P.jL = L.lacet; P.jT = L.tangage; P.jU = Math.min(0.6, Td.u); }
        if (P.jete) { P.u = clamp((Td.u - P.jU) / (1 - P.jU), P.u, 0.97); P.saute = true; if (Td.pose >= 1 && diag.semelle[P.i] < 0.02) { planter(P, y0); P.jete = false; P.jId = Td.id; } }
        continue;
      }
      if (P.jete) { P.jete = false; if (!P.sol && !G) lever(P, 0.2, false); }
      if (G) {
        // un geste : ses appuis sont ceux de la capture ; le pied qui frappe ou contrôle est en l'air
        // (25/12 : ou celui du petit pas que fait un pied resté trop loin derrière, recentrer)
        P.traine = Math.max(0, (P.traine ?? 0) - dt);
        const pose = G.appui(P.i), tient = pose && !touche && !(P.traine > 0), reste = tient ? 0 : pose && !touche ? P.traine : G.reste(P.i);
        // (un pied qui se repose dans moins d'un dixième de seconde n'a pas quitté le sol : il pivote sur place)
        // (29/12) … sauf s'il porte le corps : l'autre est en l'air, et sa hanche n'est pas encore passée devant lui (PAS.porte). Un geste qui commençait
        // le levait tout de suite, même posé depuis cinq centièmes : un contrôle puis une passe en pleine course, et le joueur flottait quatre
        // dixièmes de seconde, les deux pieds en l'air, avant de frapper
        const porte = !touche && !tient && !autre(P).sol && s > PAS.porte[0] && P.tPose < PAS.porte[1] && (P.H.x - P.out.x) * ux + (P.H.z - P.out.z) * uz < PAS.porte[2];
        if (P.sol && porte) P.garde = true;
        if (P.sol && !tient && !porte && (touche || reste > 0.1)) lever(P, clamp(reste, PAS.airMin, 0.5), false);
        else if (!P.sol) {
          // (en l'air tant que la capture l'y garde ; il descend à temps pour être posé quand elle le pose)
          if (tient) { P.u = Math.min(1, Math.max(P.u, 0.5) + dt / 0.075); P.pose = Math.max(P.pose, lisse((P.u - 0.5) / 0.5)); }
          else { P.u = Math.min(0.97, P.u + ((1 - P.u) * dt) / (reste + dt)); P.pose = lisse(1 - reste / 0.12); }
          if (P.u >= 1 && !touche && tient && !enHaut(P)) planter(P, y0);
        }
        P.saute = false;
      } else if (e.bouge) {
        if (x < appui) P.saute = false;
        if (P.sol) {
          // (22/12 : tant que l'autre est en l'air et loin de se poser, celui-ci porte le corps)
          const O = autre(P), porte = !O.sol && (O.veutTouche || Math.max(((1 - (O.xPhase ?? 1)) * dt) / Math.max(1e-5, dPhase), (1 - O.u) * O.tMin) > volS);
          if ((x >= appui && !P.saute && P.tPose > PAS.appuiMin && !porte) || touche) {
            const reste = Math.max(0.02, 1 - x), vPhase = dt > 0 ? Math.max(1e-3, dPhase / dt) : 1.5;
            lever(P, clamp(reste / vPhase, PAS.airMin, PAS.airMax), false);
          }
        } else {
          // (le pas se finit quand la foulée le pose, x = 1, d'où qu'il parte : après un geste ou un pivot, les deux pieds
          // reprennent leur place dans la foulée au lieu de se poser au milieu de leur vol. La foulée le voudrait déjà au
          // sol : il descend tout de suite. Elle ne tourne plus : un pas entamé se finit quand même)
          const reste = 1 - x + dPhase, vite = dt / P.tMin;
          // (parti avant son heure, la jambe trop courte : il ne revient pas sauter sur place, il va vers sa pose suivante)
          const du = x < appui && !P.tot ? vite : dPhase > 1e-5 ? ((1 - P.u) * dPhase) / Math.max(dPhase, reste) : dt / PAS.airMax;
          // (26/12 : et s'il s'arrête en route, il le repose ; le pied restait suspendu une seconde, le temps que la foulée revienne)
          const pas = Math.min(P.tot && P.tAir + (reste * dt) / Math.max(1e-5, dPhase) > PAS.airTrop ? vite : du, vite);
          P.u += pas; P.finDans = pas > 1e-6 ? (Math.max(0, 1 - P.u) * dt) / pas : null; // (29/12 : s, dans combien de temps il se pose)
          if (P.u >= 0.999 && !touche && !enHaut(P)) { planter(P, y0); P.saute = x >= appui; P.garde = ctx.libre < 1; }
        }
      } else {
        // à l'arrêt : le pied tient sa place ; il se replace par un petit pas, l'un après l'autre
        P.saute = true;
        // (25/12) il saute avec les autres (rendu/saut-ensemble.js) : en l'air, ses pieds reviennent sous lui
        if (P.sol && At && At.place > 0) { const q = 1 - Math.exp(-At.place * dt); P.x += (P.A.x - P.x) * q; P.z += (P.A.z - P.z) * q; P.lacet = angle(P.lacet + angle(P.lc0 - P.lacet) * q); }
        if (P.sol) {
          const ec = Math.hypot(P.A.x - P.x, P.A.z - P.z), to = Math.abs(angle(P.lc0 - P.lacet));
          P.manque = ec / PAS.ecart + to / PAS.tour; P.ec = ec; P.to = to;
          if (touche) lever(P, PAS.petit, true);
          // (22/12) un talon, arrêté : un petit saut d'appui, l'autre pied se repose à côté de la balle avant le contact
          else if (C?.vif && C.pied !== P.i && C.tau > 0.07) lever(P, clamp(0.55 * C.tau, 0.07, 0.12), true);
        } else { P.manque = P.ec = P.to = 0; P.u += dt / P.duree; if (P.u >= 1 && !touche && !enHaut(P)) planter(P, y0); }
      }
    }
    // (22/12) personne ne flotte : les deux pieds en l'air plus longtemps que n'en permet sa vitesse, l'un des deux se pose, celui qui
    // en est le plus près ; jamais celui qui va à la balle. Il s'arrêtait avec un pied en suspens, l'autre déjà levé, un quart de seconde
    if (!FG && !G && !pieds[0].sol && !pieds[1].sol) {
      const [a, b] = pieds; e.vol += dt;
      const P = a.veutTouche || a.jete ? b : b.veutTouche || b.jete ? a : a.u >= b.u ? a : b;
      // (26/12 : sauf s'il est à un dixième de seconde de se poser, à sa place : pressé, il se posait un quart de foulée trop tôt, loin de
      // sa place devant la hanche, et l'autre partait trop tôt à son tour ; en trottinant, les pieds ne suivaient plus les bras)
      const reste = e.bouge && dPhase > 1e-5 && P.xPhase > 0.5 ? ((1 - P.xPhase) * dt) / dPhase : 9;
      const v = e.vol - volS - COUREUR.vol * clamp((s - 1.8) / 0.4, 0, 1) * (1 - clamp((s - 4) / 2, 0, 1)); // (26/12 : il part un peu plus tôt, la poussée finie)
      if (v > PAS.presse * clamp((s - 1.5) / 0.5, 0, 1) && v + reste > PAS.finit * clamp((s - 1.9) / 0.5, 0, 1) && !P.veutTouche) { P.u += dt / Math.max(0.1, 0.7 * P.tMin); P.finDans = Math.max(0, 1 - P.u) * Math.max(0.1, 0.7 * P.tMin); if (P.u >= 0.999 && !enHaut(P)) { planter(P, y0); P.saute = true; P.garde = ctx.libre < 1; } }
    } else e.vol = 0;
    if (!FG && !G && !Td && !e.bouge) {
      const [a, b] = pieds, P = (a.manque ?? 0) >= (b.manque ?? 0) ? a : b, O = autre(P);
      // (24/12) il attend (rendu/attente.js) : c'est lui qui dit quel pied bouge, quand l'autre porte ; trop loin, ou trop tourné, tout de suite
      if (At && At.mene && At.k > 0.7 && P.manque < 2.6) {
        const Q = At.leve >= 0 ? pieds[At.leve] : null;
        if (Q && Q.sol && autre(Q).sol && Q.tPose > 0.06) lever(Q, At.duree, true);
      } else if (P.sol && O.sol && P.manque > 1 && O.tSol > 0.04 && (e.immobile > 0.1 || P.manque > 2.2)) {
        lever(P, clamp(PAS.petit + 0.035 * (P.manque - 1), PAS.petit, PAS.petitMax) * (P.manque > 3 ? 0.8 : 1), true);
      }
    }

    // ── 3. où sont les pieds ──
    // (22/12 : quand il pousse, le pied ne recule pas de plus : la pente du corps l'emmène déjà loin derrière ; il se posait 20 cm
    // derrière le bassin, ne tenait qu'un dixième de seconde, et les deux jambes traînaient)
    const kEq = clamp(Math.hypot(ctx.eq.x, ctx.eq.z) / 2.5, 0, 1) * kE, penche = v2.set(0, 1, 0).applyQuaternion(corps.getWorldQuaternion(q2)), pX = penche.x / Math.max(0.3, penche.y), pZ = penche.z / Math.max(0.3, penche.y);
    const butPose = !G && e.bouge && !ctx.suite && !(Ga && Ga.k > 0.4) ? e.devant : null; // (en garde, la place est écrite)
    let baisse = 0;
    for (const P of pieds) {
      const longueur = (P.lc + P.lt) * tendue, yS = y0 + (At && !e.bouge ? At.saut : 0); // (24/12 : il sautille sur place)
      if (P.sol) {
        P.tPose += dt;
        // le corps tourne au-dessus de lui : le pied pivote sur l'avant, sans quitter sa place (un demi-tour tout de suite,
        // une course dès que la jambe se tord)
        const tw = angle(P.lc0 - P.lacet), jeu = FG ? 1.5 * DEG : G ? Math.min(G.jeu, PAS.pivote) : e.bouge ? 24 * DEG : PAS.tour * 1.5;
        P.tourne = Math.max(0, P.tourne - dt);
        if (Math.abs(tw) > jeu) {
          P.tourne = 0.08;
          const dl = clamp(tw - Math.sign(tw) * jeu, -16 * dt, 16 * dt), a0 = P.lacet + P.eps, a1 = a0 + dl;
          const l = porteur(P, P.alpha); P.x += l * (Math.sin(a0) - Math.sin(a1)); P.z += l * (Math.cos(a0) - Math.cos(a1)); P.lacet = angle(P.lacet + dl);
        }
        // le déroulé : le tangage du clip, sans ses petites erreurs autour du plat ; à la pose, on part de celui du pas
        const zone = 7 * DEG, t = P.tc0;
        let al = FG ? t : t > zone ? t - zone : t < -zone ? t + zone : 0;
        al = clamp(al, -28 * DEG, PAS.talonMax);
        if (!e.bouge && !G && !FG) al = Ar && P.i === Ar.pied ? ARME.talon * Ar.k : Ga && !At ? (Ga.talon - zone) * Ga.k : At ? At.talon[P.i] * At.k : 0;
        // (26/12) il va droit devant lui (MARCHEUR, COUREUR) : le talon ne se lève que quand la jambe est tendue, et de ce qu'il lui faut ; puis le
        // pied a fini de pousser, il s'en va. La capture levait le talon trop tôt : la jambe claquait droite, de 30° à 5 en trois images
        let kM = 0, kR = 0; P.part = false;
        if (e.bouge && !G && !FG && !Ga) {
          const M = MARCHEUR, R = COUREUR, O = autre(P), derriere = (P.H.x - P.out.x) * ux + (P.H.z - P.out.z) * uz, droit = Math.max(0, Math.cos(angle(Math.atan2(ux, uz) - P.lacet - P.eps)));
          kM = e.marche * droit * lisse(derriere / 0.08);
          kR = (1 - e.marche) * droit * lisse(derriere / 0.05) * lisse((s - R.de[0]) / (R.de[1] - R.de[0]));
          const k = kM + kR;
          if (k > 0.01) {
            const pli = (kM * (M.derriere + (M.pousse - M.derriere) * (O.sol ? lisse(O.tPose / M.lache) : 0)) + kR * (R.flechi + (R.tendu - R.flechi) * lisse((derriere - R.roule[0]) / (R.roule[1] - R.roule[0])))) / k;
            const but = pliee(P, pli), leve = (kM * M.leve + kR * R.leve) / k, H = v4.copy(P.H).addScaledVector(ctx.dir, (s * R.avance * kR) / k), haut = talonA(P, H, but, 0, leve, yS);
            al += (haut - al) * Math.min(1, k);
            P.part = k > 0.5 && haut > leve - 2 * DEG && (kM > kR ? (O.sol ? O.tPose > 0.02 : s > 1.85) && P.alpha > leve - 6 * DEG : P.alpha > leve - (14 + 8 * clamp(s - 3, 0, 2) + 10 * clamp(s - 5.5, 0, 2)) * DEG);
          }
        }
        if (P.tourne > 0) al = Math.max(al, 8 * DEG); // (il pivote sur l'avant du pied, le talon décolle)
        const k = Math.exp(-P.tPose / 0.045);
        al = al * (1 - k) + P.a0 * k;
        // la jambe trop courte : le talon se lève encore
        chevillePosee(P, P.x, P.z, P.lacet, al, yS, P.out);
        // (22/12 : pour la hanche telle qu'elle sera dans PAS.avance s ; le talon ne claque pas, il lui faut trois images pour monter)
        const Hf = v4.copy(P.H); if (e.bouge && !FG && !G) Hf.addScaledVector(ctx.dir, s * PAS.avance * (1 - Math.min(1, Math.max(e.marche, kM + kR))));
        // (une figure, un pied devant la hanche : lever le talon l'éloignerait encore ; c'est le bassin qui descend)
        const devantLui = FG && (P.out.x - P.H.x) * Math.sin(P.lacet) + (P.out.z - P.H.z) * Math.cos(P.lacet) > 0.05;
        // (23/12 : debout, à l'arrêt, un homme aux pieds écartés est un peu plus bas ; il n'est pas sur la pointe des pieds. À l'accueil,
        // ton joueur avait un talon en l'air)
        const debout = !e.bouge && !G && !FG && !Ar && Hf.distanceTo(P.out) < longueur + 0.045;
        if (!devantLui && !debout && Hf.distanceTo(P.out) > longueur) {
          let lo = Math.max(al, 0), hi = FG ? PAS.talonMax : Math.max(lo, utile(P, Hf, y0));
          for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; chevillePosee(P, P.x, P.z, P.lacet, m, y0, v3); if (Hf.distanceTo(v3) > longueur) lo = m; else hi = m; }
          al = hi; chevillePosee(P, P.x, P.z, P.lacet, al, y0, P.out);
        }
        // (d'une image à l'autre, le talon ne claque pas : 14 rad/s au plus à l'arrêt, 26 à fond, comme la cheville d'un sprinteur)
        // (24/12 : 5 rad/s quand il attend ; son corps pivotait un peu, le talon montait de 2 cm d'un coup)
        const lim = 14 + (e.bouge && !G && !FG ? 1.7 * s : At ? -9 * At.k : 0);
        if (P.tPose <= dt) { P.alphaB = al = P.a0; P.alphaV = 0; } else {
          const monte = dt > 0 ? clamp((al - P.alphaB) / dt, 0, lim) : 0; P.alphaB = al; // (il pousse : le talon suit la hanche qui s'en va)
          P.alphaV = vers(P.alpha, P.alphaV, al, monte, FG ? 1e9 : PAS.talonElan * (1 + 0.4 * Math.max(0, s - 3)) * (PAS.talonCalme[0] + (1 - PAS.talonCalme[0]) * lisse((s - PAS.talonCalme[1]) / PAS.talonCalme[2])), lim, lim, dt); al = P.alpha + P.alphaV * dt;
        }
        P.alpha = al; chevillePosee(P, P.x, P.z, P.lacet, al, yS, P.out);
        orienter(P, P.lacet, al, P.qOut); verser(P, al, Math.exp(-P.tPose / 0.05), P.qOut, P.out);
        // (les orteils restent à plat pendant que le talon monte : ils plient aussi vite que lui, 22/12 ; en retard, leur bout entrait de 2 cm)
        P.plie += clamp(clamp(al, 0, 55 * DEG) - P.plie, -9 * dt, lim * dt);
        if (!FG) { const b = bas(P, P.out, P.qOut) - y0; if (b < 0) P.out.y -= b; } // (et ce qui passerait encore dessous fait monter la cheville)
        if (At && At.recule > 0) { P.out.x -= At.recule * Math.sin(P.lacet); P.out.z -= At.recule * Math.cos(P.lacet); } // (24/12 : en l'air dans le mur, ses pieds passent derrière)
        const manque = P.H.distanceTo(P.out) - longueur; P.manque2 = manque;
        const O = autre(P);
        // trop loin, ou trop tordu : il se relève (en course tout de suite ; à l'arrêt, quand l'autre pied porte)
        const tordu = Math.abs(angle(P.lc0 - P.lacet)) > PAS.tordu && !G;
        if (!FG && (manque > (G ? 0.07 : e.bouge && (O.sol || s > 2.5) ? 0.02 : 0.05) || tordu || P.part) && (e.bouge || G || O.sol) && P.tPose > 0.05) {
          lever(P, e.bouge && !G ? clamp((1 - P.xPhase) / Math.max(1e-3, dt > 0 ? dPhase / dt : 1.5), PAS.airMin, PAS.airMax) : PAS.petit, !e.bouge && !G);
          P.saute = false; P.tot = !G && !tordu && P.xPhase < (P.i ? d : g);
        } else if (manque > 0) baisse = Math.max(baisse, manque);
        // (23/12) quelqu'un tombe ou glisse dans son pied : il l'enlève
        if (En && P.sol && !FG && !G && (O.sol || e.bouge) && P.tPose > 0.05 && En.dessus(P.out.x + 0.04 * Math.sin(P.lacet), P.out.z + 0.04 * Math.cos(P.lacet)) > 0.09) { lever(P, PAS.petit, !e.bouge); P.saute = false; }
      }
      // (24/12) arrêté, un pied qui suit un chemin écrit (rendu/attente.js, PIED) ; quitté en route, un petit pas repart d'où il est
      const Fi = !P.sol && !P.jete && !FG && !G && !e.bouge && At?.fiche?.i === P.i ? At.fiche : null;
      if (P.fiche && !Fi && !P.sol) { lever(P, PAS.petit, !e.bouge); P.saute = !e.bouge; }
      P.fiche = !!Fi;
      if (Fi) {
        P.tAir += dt; P.rase = false; P.plie *= Math.exp(-dt / 0.05); P.alpha = 0; P.lv = Fi.lacet; P.tv = Fi.talon;
        chevillePosee(P, Fi.x, Fi.z, Fi.lacet, Fi.talon, y0 + Fi.y, P.out); orienter(P, Fi.lacet, Fi.talon, P.qOut);
        const b = bas(P, P.out, P.qOut) - y0; if (b < 0) P.out.y -= b;
      } else if (!P.sol && P.jete) tendre(P, Td, ctx, y0, dt);
      else if (!P.sol && FG) { P.tAir += dt; P.rase = false; P.plie *= Math.exp(-dt / 0.05); P.alpha = 0; } // (la fiche a déjà écrit sa place)
      else if (!P.sol) {
        P.tAir += dt;
        // l'écart avec le clip au départ du pas s'efface dans la première moitié du pas ; en hauteur, tout de suite
        const u = clamp(P.u, 0, 1), k = lisse(G ? P.tAir / ((P.traine > 0 ? 0.95 : 0.6) * P.duree) : u / 0.62), kf = lisse(u);
        // la pose visée : celle du clip, plus loin à l'opposé de l'accélération (freinage : devant ; virage : à l'extérieur)
        P.out.copy(P.A);
        P.out.x += P.c0.x * (1 - k); P.out.z += P.c0.z * (1 - k); P.out.y += P.c0.y * (1 - k) * (1 - k);
        // (29/12) sa place et son chemin changent avec ce que fait le corps, sans sursaut : deux ressorts, qui partent d'où ils sont quand il quitte l'herbe
        if (butPose != null) {
          if (P.tAir <= dt || P.but == null) { P.but = butPose; P.butV = 0; P.kF = kF; P.kFV = 0; }
          else { const w = EQ.suit, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { P.butV += (w * w * (butPose - P.but) - 2 * w * P.butV) * h; P.but += P.butV * h; P.kFV += (w * w * (kF - P.kF) - 2 * w * P.kFV) * h; P.kF = clamp(P.kF + P.kFV * h, 0, 1); } }
        } else P.but = null;
        if (butPose != null && !P.petit) {
          // (il se pose au moins là : devantPose)
          // (29/12) … et jamais plus loin que sa jambe : en freinant, il visait 66 cm devant sa hanche, la jambe partait tendue comme une canne
          // et tremblait au bout de sa longueur ; un homme pose le talon le genou un peu plié (EQ.tendue), aussi loin que son bassin le permet
          const hy = P.H.y - y0 - EQ.cheville, lg = EQ.tendue * (P.lc + P.lt), bP = P.but > e.pose0 ? Math.max(e.pose0, Math.min(P.but, Math.sqrt(Math.max(0, lg * lg - hy * hy)))) : P.but;
          // (29/12) de côté : la place que prend le pied dans la capture, redressée de la pente du corps, puis au dehors du virage
          // (31/12) les deux font un seul point du sol, vu de la hanche, qui glisse vers sa place (EQ.place) : « devant » et « de côté » tournaient en une image
          // quand il changeait de direction, et le pied en l'air sautait avec eux
          const L = P.H.y - P.A.y, pl = pX * ux + pZ * uz, D = placer(P, ux * bP + (L * (pX - ux * pl) + dLx) * kE, uz * bP + (L * (pZ - uz * pl) + dLz) * kE, dt), da = D.x * ux + D.z * uz;
          const x = da - ((P.out.x - P.H.x) * ux + (P.out.z - P.H.z) * uz), m0 = x > 0.08 ? x : x > -0.08 ? (x + 0.08) * (x + 0.08) / 0.32 : 0, kp = lisse((u - EQ.vers[0]) / EQ.vers[1]), c = m0 + (x - m0) * kEq;
          P.out.x += (ux * c + D.x - ux * da) * kp; P.out.z += (uz * c + D.z - uz * da) * kp;
          // (31/12, lot 61) où ce pas se poserait, vu du monde : unGeste s'en sert pour finir au bon endroit après la balle
          { const r = (1 - u) * Math.max(P.tMin, P.duree); (P.pl ??= V()).set(P.H.x + ux * s * r + D.x, y0 + EQ.cheville, P.H.z + uz * s * r + D.z); P.plT = r; P.plVu = image; }
          // (près d'un joueur couché, En, il garde l'enjambée haute de la capture : le chemin d'une foulée, plus bas, lui rentrait dans la jambe 88 fois sur 96
          // au lieu de 73 ; tools/jeu-banc-corps.ts, « Un joueur couché »)
          fouler(P, G || Ga || ctx.suite || En ? 0 : lisse((s - FOULEE.de[0]) / (FOULEE.de[1] - FOULEE.de[0])) * (1 - lisse((s - FOULEE.a[0]) / (FOULEE.a[1] - FOULEE.a[0]))) * (1 - e.marche) * (1 - P.kF)
            * lisse((Math.cos(ctx.cap) * uz + Math.sin(ctx.cap) * ux - FOULEE.cap[0]) / (FOULEE.cap[1] - FOULEE.cap[0])), bP, ctx, dt);
          // (29/12) il freine : le pied ne repasse pas derrière lui comme dans une foulée de course ; il va tout droit se reposer devant, au ras de l'herbe
          // (il part et il arrive à la vitesse de l'herbe, −s vue de la hanche : une courbe de Hermite ; sinon la jambe sursaute aux deux bouts)
          if (P.kF > 0.01) {
            const a0 = P.r0.x * ux + P.r0.z * uz, sT = s * Math.max(P.tMin, P.duree), c = (a0 + (bP - a0) * lisse(u) - sT * (EQ.quitteSol * u * (1 - u) * (1 - u) - EQ.revient * u * u * (1 - u)) - (P.out.x - P.H.x) * ux - (P.out.z - P.H.z) * uz) * P.kF;
            P.out.x += ux * c; P.out.z += uz * c; P.out.y += (y0 + P.h + EQ.haut0 * Math.sin(Math.PI * u) - P.out.y) * P.kF;
          }
        } else fouler(P, 0, 0, ctx, dt);
        if (ctx.suite) P.out.addScaledVector(ctx.suite, kf); // (22/12, l'arrêt : là où le corps s'arrêtera, pas là où s'arrête la capture)
        if (Ga && !G) pasGlisse(P, Ga, ctx, y0, u);
        if (En && !G && e.bouge) {
          // (23/12 : où la foulée le poserait : devant la hanche telle qu'elle sera, de son côté)
          const av = (butPose ?? e.devant) + s * (1 - u) * Math.max(P.tMin, P.duree), lat = (P.out.x - P.H.x) * uz - (P.out.z - P.H.z) * ux, k = lisse(u / 0.7);
          aCote(P, En, P.H.x + ux * av + uz * lat, P.H.z + uz * av - ux * lat, dt); P.out.x += P.ex * k; P.out.z += P.ez * k;
        }
        if (P.petit) P.out.y += ((At ? At.haut : 0.055) + 0.12 * Math.min(0.5, Math.hypot(P.c0.x, P.c0.z))) * 4 * u * (1 - u) * (Ga ? 1 - Ga.k : 1);
        P.lv = P.lc0 + P.dL * (1 - k) + (P.petit && !G && !Ga && !P.veutTouche ? devancer(P, u) : 0);
        P.tv = P.tc0 + P.dT * (1 - k) - P.ft * P.kf; P.tv += (P.fc - P.tv) * P.fp * P.kf; P.kR = Math.min(1, P.tAir / 0.08);
        // (22/12, au soir) un pas écourté (« personne ne flotte ») : le pied se redresse en descendant ; il se posait la pointe en bas, à
        // 60°, et les orteils entraient de 4 cm dans l'herbe
        if (!G && !P.veutTouche && u > 0.5) P.tv += (clamp(P.tv, -PAS.pose, PAS.pose) - P.tv) * lisse((u - 0.5) / 0.42);
        if (P.kF > 0.01 && butPose != null && !P.petit) P.tv += (P.t0 * (1 - lisse(u / 0.5)) + EQ.talon * lisse((u - 0.3) / 0.5) - P.tv) * P.kF;
        composer(P, P.lv, P.tv, P.kR, P.qOut);
        if (G && C && C.pied !== P.i && C.tau > 0 && C.b.y < 0.5 && ctx.rayon > 0) appuiLibre(P, C, ctx.rayon, kf);
        if (!G) laisserPasser(P, C, ctx, dt);
        if (!G && !Ga && (!P.veutTouche || P.cote)) contourner(P, autre(P), u, dt, P.veutTouche);
        // (le genou ne claque pas : une jambe qui se tend ralentit avant d'être droite)
        detendre(P, lisse(P.tAir / PAS.detend) * (1 - lisse((u - 0.8) / 0.2)));
        // l'arrivée au sol : la semelle descend jusqu'à l'herbe ; jamais dessous
        const b = bas(P, P.out, P.qOut) - y0, pres = G ? P.pose : lisse((u - 0.62) / 0.38);
        const garde = 0.026 * Math.min(1, u / 0.12, G ? 1 - pres : (1 - u) / 0.16) + (G || P.petit ? 0 : passage(s, Math.max(P.tMin, P.duree), u) * (Ga ? 1 - 0.65 * Ga.k : 1) * (1 - (1 - FOULEE.passe) * P.kf));
        let hs = b;
        if (b < garde) { P.out.y += garde - b; hs = garde; }
        else if (pres > 0) { P.out.y -= (b - garde) * pres; hs = b - (b - garde) * pres; }
        // (22/12 : et elle y arrive. Une place trop loin de la hanche, là où elle sera à la pose, se rapproche ; la jambe, tendue à fond,
        // laissait le pied planer à 4 cm de l'herbe pendant cinq images, à la sortie d'un freinage en virage)
        if (pres > 0) {
          const av = G || P.petit ? 0 : s * (1 - u) * P.tMin, hx = P.H.x + ux * av, hz = P.H.z + uz * av, vy = P.H.y - P.out.y;
          const l = Math.hypot(P.out.x - hx, P.out.z - hz), lm = Math.sqrt(Math.max(0.01, longueur * longueur - vy * vy));
          if (l > lm) { const m = (1 - lm / l) * pres; P.out.x += (hx - P.out.x) * m; P.out.z += (hz - P.out.z) * m; }
        }
        // (31/12) … et cette place-là est à sa portée avant que le pied y aille (arriver) : reprise seulement après l'élan, la jambe trop courte ramenait le pied
        // de 19 à 8 cm devant sa hanche, puis il repartait en avant pour se poser. On le voyait hésiter au bout de chaque pas de trot
        if (!FG && !P.jete && !G && ctx.libre >= 1) arriver(P, finDuPas(P));
        // (la semelle frôle l'herbe en fin de pas : le pied y est, il se plante là, il ne rase pas le sol sur dix centimètres)
        P.rase = !G && !P.petit && e.bouge && u > 0.8 && hs < 0.013 && !P.veutTouche;
        if (En) { const h = auDessus(P, En, P.lv); if (h > 0.01) { P.dessus = h + 0.03; const m = P.dessus - (bas(P, P.out, P.qOut) - y0); if (m > 0) { P.out.y += m; P.rase = false; } } }
        P.plie *= Math.exp(-dt / 0.05);
        P.alpha = 0;
      }
    }

    // ── 4. le pied qui touche la balle, puis aucun pied dans la balle ──
    diag.contact = 0;
    if (FG) for (const P of pieds) {
      // (le contact est dans la fiche ; l'écart des touches de la course repart de rien)
      vitesseDuPied(P, ctx, dt); P.enTouche = false; P.offT = 1; P.cL = P.cT = P.cR = P.oL = P.oT = P.oR = 0; P.cur.set(0, 0, 0); P.off0.set(0, 0, 0);
      if (P.wC > 0) diag.contact = 1;
    } else for (const P of pieds) toucher(P, ctx, C, y0, dt);
    // (l'élan du pied : ni posé, ni dans une fiche, ni après un saut de la racine)
    for (const P of pieds) {
      // (26/12) une passe ou une frappe qui s'arme : pas de sursaut non plus. La balle repoussait le pied de 20 cm en une image quand l'élan la
      // traversait (une frappe sur dix) ; de plus en plus libre en arrivant dessus, le pied qui frappe y est exactement
      const tau = FG && !P.sol && !ctx.saut && ctx.libre >= 1 ? FG.avant() : 0;
      if (tau > 0.02) {
        if (tau > PAS.libre || P.retard > 0.003) { suivre(P, dt, PAS.elanTir * (FG.auTir(P.i) ? Math.max(1, (PAS.libre / tau) ** 2) : 1), y0); P.retard = P.out.distanceTo(P.vise); } else P.viseOk = false;
        continue;
      }
      P.retard = 0;
      if (P.sol || FG || ctx.saut || ctx.libre < 1) { P.viseOk = false; P.elanOk = !ctx.saut && ctx.libre >= 1; continue; }
      suivre(P, dt, P.enTouche || P.jete || (G && P.offT < 0.2) ? PAS.elanGeste : PAS.elan, y0);
      // (26/12 : il vient de quitter l'herbe, le corps file ; c'est la jambe qui l'emmène, elle ne se tend pas d'un coup)
      if (e.bouge && !G && !FG && !Ga && !P.enTouche && !P.jete && P.u < COUREUR.emmene) {
        const L = pliee(P, COUREUR.tendu * (1 - lisse(P.u / COUREUR.emmene)) * lisse((s - COUREUR.de[0]) / (COUREUR.de[1] - COUREUR.de[0]))), D = P.H.distanceTo(P.out);
        if (D > L) P.out.sub(P.H).multiplyScalar(L / D).add(P.H);
      }
      const b = bas(P, P.out, P.qOut) - y0; if (b < 0.004) P.out.y += 0.004 - b;
    }
    for (const P of pieds) P.pousse = 0;
    if (!ctx.balle || !(ctx.rayon > 0)) pieds.forEach(rendreEcart);
    else for (const P of pieds) {
      if (FG && (P.sol || FG.auBallon(P.i))) {
        // (posé, il ne patine pas : la fiche l'a posé à côté ; l'écart qu'il avait en se posant, il le garde jusqu'à ce qu'il se lève)
        if (!P.sol) {
          // (31/12, lot 63 : au contact, l'écart qu'il avait en arrivant finit de s'effacer, il ne tombe pas d'un coup)
          const l = P.part ? P.ecarte.length() : 0, m = PAS.rendBalle * dt;
          if (l > m) P.out.add(P.ecarte.multiplyScalar(1 - m / l)); else P.ecarte.set(0, 0, 0);
          P.tK = 0; P.part = true; continue;
        }
        P.ecarte.set(Math.sin(P.tA) * P.tK, 0, Math.cos(P.tA) * P.tK); P.out.add(P.ecarte); P.part = true;
        continue;
      }
      v4.copy(P.out);
      if (FG && FG.tir() && !P.veutTouche) { degager(P, ctx, C, y0, dt, true); degagerTibia(P, ctx, dt); degager(P, ctx, C, y0, 0, true); }
      // (hors d'une fiche, si unGeste a déjà sorti ce pied de la balle cette image-ci, on ne fait que rattraper ce que l'élan aurait remis
      // dedans : le même côté, sans retourner, dt 0)
      else { const suit = !FG && P.ge && P.ge.oui; degagerTibia(P, ctx, dt); degager(P, ctx, FG ? FG.contact(P.i) : C, y0, suit ? 0 : dt, suit && P.ge.haut && P.ge.n > 0); }
      // (30/12) planté dans l'herbe, il ne s'écarte pas plus vite que PAS.ecarte : une passe à 11 m/s qui lui filait entre les jambes le faisait sauter
      // de 18 cm pour une seule image, et revenir ; le genou claquait. Si vite passée, elle ne se voit pas dans la chaussure
      v2.copy(P.out).sub(v4);
      // (31/12, lot 64 : en l'air aussi, quand elle file et qu'il ne la joue pas : une frappe à 26 m/s dans la jambe d'un copain emportait son pied d'un mètre)
      const file = !P.sol && !FG && !ctx.saut && !P.enTouche && !(P.veutTouche && C.tau > 0) && P.file > 0;
      if (file || (P.sol && !FG && !ctx.saut)) { v1.copy(v2).sub(P.ecarte); const l = v1.length(), m = PAS.ecarte * dt; if (l > m) { v2.copy(P.ecarte).addScaledVector(v1, m / l); P.out.copy(v4).add(v2); } if (file) P.part = true; }
      else {
        // (31/12, lot 63) en l'air, l'écart se rend à PAS.rendBalle m/s au plus : le pied fait le tour de la balle, il ne revient pas d'un bond dès qu'elle
        // est passée. Rendu, il ne remet pas le pied dedans (degager, dt 0). Une touche en cours garde son écart dans son chemin (unGeste)
        const seul = !ctx.saut && dt > 0 && (!!FG || !(P.enTouche || (P.ge && P.ge.oui)));
        if (seul && P.part) {
          v1.copy(P.ecarte).sub(v2); const l = v1.length(), m = PAS.rendBalle * dt;
          if (l > m) {
            P.out.copy(v4).add(v2).addScaledVector(v1, 1 - m / l); const nA = P.nA, nOk = P.nOk; P.nOk = false;
            degager(P, ctx, FG ? FG.contact(P.i) : C, y0, 0, !!FG && FG.tir() && !P.veutTouche); P.nA = nA; P.nOk = nOk; v2.copy(P.out).sub(v4);
          }
        }
        P.part = seul;
      }
      P.ecarte.copy(v2);
      P.pousse = v4.distanceTo(P.out); // (ce qu'il a fallu l'écarter du ballon : le banc le lit)
    }

    // ── 5. le bassin descend si une jambe est trop courte ──
    for (const P of pieds) if (P.sol || P.wC > 0.5) baisse = Math.max(baisse, P.H.distanceTo(P.out) - (P.lc + P.lt) * tendue);
    // (22/12 : un geste dessiné sait d'avance que la balle sera au bout de la jambe, rendu/figures.js)
    let fente = false;
    if (FG) for (const P of pieds) { const c = FG.contact(P.i); if (!c || FG.tir()) continue; fente = true; if (c.tau > 0) baisse = Math.max(baisse, c.manque); }
    const cb = clamp(baisse * 1.25, 0, fente ? PAS.fente : PAS.bassin), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, om = cb > e.bassin ? 26 : 13;
    for (let i = 0; i < n; i++) { e.bassinV += (om * om * (cb - e.bassin) - 2 * om * e.bassinV) * h; e.bassin += e.bassinV * h; }
    const db = e.bassin * ctx.libre;
    // (la jambe rendue au clip en 0,1 s : ce qui la retient — genou, cheville, vrille — cède d'une part égale à chaque image, au lieu
    // de tout lâcher à la dernière)
    e.cede = ctx.libre < e.libre; e.libre = ctx.libre; e.balle = ctx.balle; e.rayon = ctx.rayon;
    e.lache = ctx.libre < 1 ? Math.min(1, dt / Math.max(dt, ctx.libre * 0.1)) : 0;
    if (db > 1e-4) { corps.position.y -= db; for (const P of pieds) { P.H.y -= db; P.K.y -= db; P.A.y -= db; P.A0.y -= db; } }
    // (matrices : le corps entier descend, une seule mise à jour)
    corps.updateMatrixWorld(true);

    // ── 6. la jambe : cinématique inverse, orientation du pied, orteils ──
    for (const P of pieds) {
      // (29/12) un geste commence ou finit : pendant 0,16 s les jambes sont rendues à la pose (ctx.libre remonte de 0 à 1, rendu/animateur.js). Mais le
      // pied que la foulée vient de poser, ou qui porte encore le corps (P.garde), reste à sa place dans l'herbe : il y est quel que soit le clip. Et celui
      // dont l'heure approche descend quand même, sous une pente de PAS.tombe m/s jusqu'à l'herbe, jamais plus vite. Avant, la pose d'un contrôle qui
      // s'efface le remontait, la passe suivante reprenait les jambes à son tour, et le joueur flottait quatre dixièmes de seconde, les deux pieds en l'air
      // (P.dessus : la hauteur qu'il garde au-dessus d'un joueur couché, rendu/enjamber.js ; sans elle, il redescendait dans son corps)
      if (ctx.libre >= 1) P.garde = false;
      // (31/12) … jusqu'à ce que le corps s'en aille pour de bon : il tombe, on le fauche. Le pied gardé cède alors dans la seconde moitié du passage ; il
      // lâchait à la dernière image, et la jambe passait d'un coup de tendue à pliée de cent degrés
      if (ctx.libre < 1 && (!P.garde || e.cede)) { const k = (1 - ctx.libre) * (P.garde ? 1 - lisse(ctx.libre / 0.6) : 1); P.out.lerp(P.A0, k); P.qOut.slerp(P.Qf, k); }
      // (marge : ce dont il peut descendre sans entrer dans l'herbe. Quand la foulée rend la main, ce qui reste de la descente s'efface à la même pente,
      // sans jamais passer sous la marge : un pied que la pose ramenait au sol d'un coup s'y enfonçait de dix centimètres)
      const tombe = !P.sol && P.finDans != null && !P.petit && !(P.fouet && P.fk > 0.7);
      if (tombe || P.tard > 0) {
        const marge = bas(P, P.out, P.qOut) - y0 - 0.02 - P.dessus, trop = marge - PAS.tombe * (P.finDans ?? 0);
        P.tard = tombe && trop > P.tard ? Math.min(trop, P.tard + PAS.tombe * dt) : Math.max(0, Math.min(tombe ? trop : P.tard - PAS.tombe * dt, marge));
        // (30/12) … mais pas à travers la balle : il s'arrête dessus. Une semelle qui se pose sur elle à la fin de son pas y descendait de 10 cm
        if (!P.sol) { P.out.y -= P.tard; if (P.tard > 0.002 && ctx.balle && ctx.rayon > 0 && ctx.balle.y < 1.2) { const m = Math.min(P.tard, dessusDe(P, ctx.balle, ctx.rayon - 0.006, ctx.rayon - 0.006)); P.out.y += m; P.tard -= m; } }
      }
      // (23/12 : une surface peut ouvrir le genou du côté où regarde le pied : la jambe qui roule la balle d'un arc-en-ciel)
      const ouvre = FG && FG.contact(P.i) ? SURFACES_PIED[FG.contact(P.i).surface]?.genou : null;
      P.kGenou += clamp((ouvre ?? (FG ? (P.sol ? 0.4 : 0.5) : P.jete ? 0.62 : Ga && Ga.k > 0.5 ? 0.6 : P.sol ? 0.3 : 0.12)) - P.kGenou, -dt * 1.5, dt * (ouvre ? 8 : FG ? 4 : 1.5));
      P.vif = P.enTouche || P.jete || P.wC > 0 || !!FG || (!!G && G.jeu > 90 * DEG);
      P.repli = clamp((P.repli ?? 0) + (!FG && !P.sol && P.wC <= 0 && !P.veutTouche && ctx.libre >= 1 ? 1 : -1) * dt / 0.08, 0, 1);
      if (!P.sol) replier(P, P.repli);
      // (31/12) … ni raide jusqu'à l'herbe : la fin du pas d'un coureur (arriver)
      if (!P.sol && !FG && !P.jete && ctx.libre >= 1 && P.wC < 1) arriver(P, finDuPas(P));
    }
    ecarterJambes(FG, dt, ctx);
    if (ctx.coup) cogner(ctx.coup, ctx);
    for (const P of pieds) {
      jambe(P, qHanches, dt);
      // (23/12, Bola : « un jeu triple A ») les os de la jambe telle qu'on la voit, pour ce qui les lit avant le rendu : l'ombre sous
      // les pieds, celles des lampes, les marques dans l'herbe, le ballon qui s'écrase. Ils lisaient la jambe d'avant ce calcul : les
      // ombres étaient à 13 cm des pieds, à plus de 35 une fois sur dix, et les joueurs flottaient au-dessus de l'herbe.
      P.haut.updateMatrixWorld(true);
      if (P.rase && !P.sol && P.wC <= 0 && bas(P, P.out, P.qOut) - y0 < 0.02) { planter(P, y0); P.saute = P.xPhase >= (P.i ? d : g); }
      // (le pas suit son propre trajet : ni l'écart du genou, ni celui des deux jambes. Compté dans son élan, l'écart s'ajoutait à chaque image et lançait le
      // pied loin de sa place, jusqu'à la poitrine quand le jeu ralentit après un but)
      v3.copy(P.retenu ? P.sans : P.out); v3.x -= P.hx; v3.z -= P.hz; if (P.part) v3.sub(P.ecarte); // (… ni ce dont le ballon l'écarte)
      // (31/12) sa vitesse se lit sur 2,5 ms au moins : entre deux images presque au même instant (les films d'essai redessinent sans avancer le temps), un
      // écart d'un millimètre en faisait mille mètres par seconde, et le pied partait à hauteur de poitrine
      if (dt > 0) P.vA.lerp(v1.copy(v3).sub(P.prec).multiplyScalar(1 / dt), Math.min(1, dt / 0.0025)); else P.vA.set(0, 0, 0);
      P.vit = Math.hypot(P.vA.x, P.vA.z); P.prec.copy(v3);
      diag.tenus[P.i] = P.sol; diag.pas[P.i] = P.u; diag.semelle[P.i] = bas(P, P.out, P.qOut) - y0;
    }
    diag.bassin = e.bassin;
  }

  const brut = { nv: V(), p2: V(), v: V() };
  /**
   * (30/12) Rien ne va et vient d'une image à l'autre. Presque tendue, la jambe montre au genou trois ou quatre fois ce qui bouge à la cheville :
   * un millimètre d'hésitation y devenait un tremblement, quatre fois par minute et par joueur. En l'air, la part du mouvement qui repart en sens
   * inverse de l'image d'avant s'en va : un quart de ce dont l'angle du genou et la direction de la jambe ont changé de vitesse. Ce qui file droit
   * n'a aucun retard, ce qui accélère s'écarte de quelques millimètres. Le côté où regarde le genou, au sol aussi. Le pas, lui, continue de lire
   * sa propre cheville (P.out), pas celle-là : rien ne s'ajoute d'une image à l'autre. nv, p2 : corrigés sur place ; rend la longueur de la jambe.
   */
  function sansTrembler(P, nv, p2, D, suite, dt) {
    const T = PAS.net, lc = P.lc, lt = P.lt, h = P.hier ??= { n: 0, g1: 0, g2: 0, n1: V(), n2: V(), p1: V(), p2: V() };
    if (!suite || P.poleOk) h.n = 0; // (la jambe qui frappe est écrite, rendu/frappes.js)
    const g = Math.acos(clamp((lc * lc + lt * lt - D * D) / (2 * lc * lt), -1, 1)), part = 0.25 * Math.min(1, (T.image / Math.max(dt, 1e-3)) ** 2);
    const k = P.sol || e.figure || P.wC > 0 || P.enTouche || e.libre < 1 ? 0 : part * lisse((1 - P.u) / T.fin);
    brut.nv.copy(nv); brut.p2.copy(p2); let D2 = D;
    if (h.n >= 2) {
      if (k > 0) {
        const g2 = clamp(g - k * (g - 2 * h.g1 + h.g2), 0.5, Math.PI - 0.05); D2 = Math.sqrt(lc * lc + lt * lt - 2 * lc * lt * Math.cos(g2));
        nv.multiplyScalar(1 - k).addScaledVector(h.n1, 2 * k).addScaledVector(h.n2, -k).normalize();
        // (jamais plus bas que son pas quand il rase l'herbe)
        const sous = D * brut.nv.y - D2 * nv.y; if (sous > 0 && P.u < 0.3) { const v = brut.v.copy(nv).multiplyScalar(D2); v.y += sous; D2 = Math.min(v.length(), (lc + lt) * 0.9992); nv.copy(v).normalize(); }
      }
      p2.multiplyScalar(1 - part).addScaledVector(h.p1, 2 * part).addScaledVector(h.p2, -part);
      p2.addScaledVector(nv, -p2.dot(nv)).normalize();
    }
    h.g2 = h.g1; h.g1 = g; h.n2.copy(h.n1); h.n1.copy(brut.nv); h.p2.copy(h.p1); h.p1.copy(brut.p2); h.n = Math.min(2, h.n + 1);
    return D2;
  }

  /** La cinématique inverse d'une jambe : la cheville en P.out, le pied orienté en P.qOut ; le genou garde son plan. */
  function jambe(P, qH, dt) {
    const H = P.H, K = P.K, A = P.A0, lc = P.lc, lt = P.lt;
    // le plan du genou dans le clip ; presque tendue (ou le genou un peu en arrière, dans certaines captures), il se lit sur
    // l'avant de la cuisse (22/12 : sur l'avant du pied, la cuisse vrillait de 140° en une image au départ d'un trébuchement)
    const a = v0.copy(A).sub(H); const la = a.length() || 1; a.multiplyScalar(1 / la);
    const p = v1.copy(K).sub(H); p.addScaledVector(a, -p.dot(a));
    const fw = v2.copy(P.axeGenou).applyQuaternion(P.qCuisse); fw.addScaledVector(a, -fw.dot(a)).normalize();
    const lp = p.length();
    if (lp < 0.06) p.lerp(fw.multiplyScalar(0.06), 1 - lp / 0.06);
    p.normalize();
    const nv = v3.copy(P.out).sub(H); let D = nv.length() || 1; nv.multiplyScalar(1 / D);
    D = clamp(D, Math.abs(lc - lt) + 0.02, (lc + lt) * 0.9992);
    // (le genou d'un footballeur ne s'ouvre ni ne se plie à plus de 1 700° par seconde : une cible qui saute, il la rejoint en
    // deux ou trois images)
    const suite = P.genou != null && dt > 0;
    let g = Math.acos(clamp((lc * lc + lt * lt - D * D) / (2 * lc * lt), -1, 1));
    if (suite) {
      // (se plier plus vite que ça, il le peut : sinon la semelle passerait sous l'herbe)
      const m = Math.max((P.poleOk ? PAS.genouTir : P.vif ? PAS.genouGeste : PAS.genou) * dt, Math.abs(g - P.genou) * e.lache), g2 = clamp(g, P.genou - Math.max(m, 1850 * DEG * dt), P.genou + m);
      if (g2 !== g) { g = g2; D = Math.sqrt(lc * lc + lt * lt - 2 * lc * lt * Math.cos(g)); }
    }
    P.genouV = suite ? (g - P.genou) / dt : 0; P.genou = g;
    D = amortirGenou(P, H, nv, g, D, suite, dt);
    // le genou suit la jambe qui tourne, et regarde un peu où regarde le pied
    q0.setFromUnitVectors(a, nv);
    const p2 = v4.copy(p).applyQuaternion(q0);
    const f2 = v2.copy(P.f).applyQuaternion(P.qOut); f2.y = 0; const lf = f2.length();
    if (P.poleOk) p2.copy(P.pole); // (la jambe qui frappe : son plan est écrit, rendu/frappes.js)
    else if (lf > 0.3) {
      // (sans marche : la part du pied s'efface quand il pointe vers le bas ou à l'opposé du genou ; plus de saut de 40°)
      f2.multiplyScalar(1 / lf); f2.addScaledVector(nv, -f2.dot(nv)).normalize();
      p2.lerp(f2, P.kGenou * lisse((lf - 0.3) / 0.4) * lisse((f2.dot(p2) + 0.2) / 0.7));
    }
    p2.addScaledVector(nv, -p2.dot(nv)).normalize();
    // (26/12) le pied ne se tord pas sous le genou : le tibia et la cheville font 45°, le reste vient de la hanche, c'est la cuisse qui tourne
    // (elle tourne en un dixième de seconde, elle ne saute pas : le genou partait d'un coup sur le côté)
    {
      const T = PAS.tord; let r = 0;
      if (!P.poleOk && lf > 0.3) { const de = Math.acos(clamp(f2.dot(p2), -1, 1)); r = clamp(de - T.libre, 0, T.hanche) * (1 - lisse((de - T.perd[0]) / (T.perd[1] - T.perd[0]))) * lisse((lf - 0.3) / 0.4); if (vN.crossVectors(p2, f2).dot(nv) < 0) r = -r; }
      if (suite && P.tord != null) { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { P.tordV += (T.vite * T.vite * (r - P.tord) - 2 * T.vite * P.tordV) * h; P.tord += P.tordV * h; } } else { P.tord = r; P.tordV = 0; }
      if (!P.poleOk && Math.abs(P.tord) > 1e-3) p2.applyAxisAngle(nv, P.tord);
    }
    (P.dirN ??= V()).copy(p2);
    if (!P.poleOk && Math.abs(P.eG) > 1e-3) p2.applyAxisAngle(nv, P.eG); // (l'autre jambe est là : ecarterJambes)
    // (22/12) la cuisse ne vrille pas : presque tendue, la jambe n'a plus de plan net et le genou changeait de côté en une image
    // (110° au départ d'un trébuchement) ; il tourne autour de la jambe à 1 400° par seconde au plus
    if (suite) {
      const avant = f2.copy(P.dirG); avant.addScaledVector(nv, -avant.dot(nv)); const la2 = avant.length();
      if (la2 > 0.25) {
        avant.multiplyScalar(1 / la2);
        const an = Math.acos(clamp(avant.dot(p2), -1, 1)), m = Math.max(PAS.vrille * dt, an * e.lache);
        if (an > m) { const sens = vN.crossVectors(avant, p2).dot(nv) < 0 ? -1 : 1; p2.copy(avant).applyAxisAngle(nv, sens * m); }
      }
    }
    // (31/12) en allant à la balle aussi, de plus en plus librement jusqu'au contact : lâchée d'un coup dès que le pied y allait, la cuisse sautait de 48°
    if (suite && !P.sol && !P.poleOk && P.wC < 1 && e.libre >= 1 && P.cuisseD) D = retenirCuisse(P, H, nv, p2, D, dt, PAS.cuisse * (1 + PAS.cuisseBalle * Math.max(0, P.wC)));
    const D0 = D; D = sansTrembler(P, nv, p2, D, suite, dt);
    const cA = clamp((lc * lc + D * D - lt * lt) / (2 * lc * D), -1, 1), sA = Math.sqrt(1 - cA * cA);
    const K2 = vP.copy(H).addScaledVector(nv, lc * cA).addScaledVector(p2, lc * sA);
    const A2 = vC.copy(H).addScaledVector(nv, D);
    // (la cuisse affichée et sa vitesse : un coup de pied part d'elles, rendu/frappes.js)
    { const d = b3.copy(K2).sub(H).multiplyScalar(1 / lc); if (suite && P.cuisseD) (P.cuisseV ??= V()).copy(d).sub(P.cuisseD).multiplyScalar(1 / dt); else if (P.cuisseV) P.cuisseV.set(0, 0, 0); (P.cuisseD ??= V()).copy(d); P.poleOk = false; }
    P.out.copy(H).addScaledVector(brut.nv, D0); // (22/12) hors de portée, la cheville s'arrête où la jambe finit : le pied se plantera là, pas plus loin
    // les deux repères (os, normale du plan du genou), avant et après
    const n1 = vN.crossVectors(a, p).normalize(), n2 = b3.crossVectors(nv, p2).normalize();
    const u1 = P.t1 ??= V(), u2 = P.t2 ??= V();
    u1.copy(K).sub(H).multiplyScalar(1 / lc); u1.addScaledVector(n1, -u1.dot(n1)).normalize();
    u2.copy(K2).sub(H).multiplyScalar(1 / lc);
    entreReperes(u1, n1, u2, n2, q0); q1.copy(q0).multiply(P.qCuisse); // la cuisse, dans le monde
    u1.copy(A).sub(K).multiplyScalar(1 / lt); u1.addScaledVector(n1, -u1.dot(n1)).normalize();
    u2.copy(A2).sub(K2).multiplyScalar(1 / lt);
    entreReperes(u1, n1, u2, n2, q0); q3.copy(q0).multiply(P.qTibia); // le tibia
    P.haut.quaternion.copy(qH).invert().multiply(q1);
    P.milieu.quaternion.copy(q1).invert().multiply(q3);
    q0.copy(P.qOut).multiply(P.liaison); // le pied
    q1.copy(q3).invert().multiply(q0);
    if (P.qBout && dt > 0) { const an = 2 * Math.acos(Math.min(1, Math.abs(P.qBout.dot(q1)))), m = Math.max(PAS.cheville * dt, an * e.lache); if (an > m) q1.copy(P.qBout.slerp(q1, m / an)); }
    (P.qBout ??= Q()).copy(q1); P.bout.quaternion.copy(q1);
    P.dirG.copy(p2);
    // (22/12, au soir) posés, les orteils sont à plat sur l'herbe et rien d'autre : le clip les pliait déjà, les deux s'ajoutaient (la
    // pointe se relevait de 30° pendant la poussée, une fois sur dix) ; en l'air, ils reprennent la pose du clip
    if (P.orteil) {
      P.kO = clamp(P.kO + (P.sol ? dt / 0.05 : -dt / 0.09), 0, 1);
      if (P.kO > 0) P.orteil.quaternion.slerp(P.orteil0, P.kO * e.libre);
      if (P.plie > 0.01) P.orteil.quaternion.premultiply(q0.setFromAxisAngle(P.axeOrteil, -P.plie * 0.9));
      // (31/12) … et comme la cheville, ils ne claquent pas : une capture de course les dépliait de 50° en une image
      if (P.qOrteil && dt > 0) { const o = P.orteil.quaternion, an = 2 * Math.acos(Math.min(1, Math.abs(P.qOrteil.dot(o)))), m = Math.max(PAS.cheville * dt, an * e.lache); if (an > m) o.copy(P.qOrteil.slerp(o, m / an)); }
      (P.qOrteil ??= Q()).copy(P.orteil.quaternion);
    }
  }

  const but = { A: V(), q: Q(), lacet: 0, tangage: 0 };
  /**
   * La pose du pied (cheville, orientation) qui met la surface contre la balle, dont le centre est en c, pour la pousser
   * vers (dx, dz). corpsCap : le cap du corps (monde) ; la hanche tourne au plus de 85° vers l'extérieur, 45° vers l'intérieur.
   * lacet, s (dribbles dessinés) : le cap du pied, et l'endroit du pied qui touche, quand le geste les décide. roulis (frappes) : le pied
   * tourné autour de la poussée, la pointe vers l'extérieur ; il touche au même endroit, dans le prolongement d'une jambe qui penche.
   */
  function poseContact(P, surface, c, dx, dz, rayon, corpsCap, out, lacet = null, s = null, roulis = 0) {
    const F = SURFACES_PIED[surface] ?? SURFACES_PIED.avant;
    // (lacet + : la pointe vers l'extérieur de la jambe, à gauche pour la gauche)
    let lac = Math.atan2(dx, dz) + P.sg * F.lacet * DEG;
    // (la semelle se pose sur la balle, le pied droit devant la hanche : la direction où elle la ramène ne le tourne pas)
    if (surface === 'semelle') lac = Math.atan2(c.x - P.H.x, c.z - P.H.z);
    if (corpsCap != null) {
      // (au-delà des deux butées, la plus proche ; et la même tant que dure le contact : la cheville ne passe pas de l'une à
      // l'autre en une image)
      let x = angle(lac - corpsCap) * P.sg;
      if (x > 85 * DEG || x < -45 * DEG) { const dehors = P.butee ? P.butee > 0 : x > 0 || x < -160 * DEG; P.butee = dehors ? 1 : -1; x = dehors ? 85 * DEG : -45 * DEG; } else P.butee = 0;
      lac = corpsCap + P.sg * x;
    }
    if (lacet != null) lac = lacet + P.eps;
    out.lacet = angle(lac - P.eps); out.tangage = F.tangage * DEG;
    orienter(P, out.lacet, out.tangage, out.q);
    // (du pied vers le ballon, puis vu du pied : la chaussure s'arrête contre lui)
    const pe = F.pente * DEG; vP.set(dx * Math.cos(pe), Math.sin(pe), dz * Math.cos(pe));
    vN.copy(vP).applyQuaternion(q0.copy(out.q).conjugate());
    const k = toucheEn(s ?? F.s, AXE, 0, vN.dot(P.f), vN.y, vN.dot(P.l) * P.sg, rayon);
    point(P, s ?? F.s, AXE, out.q, v0);
    out.A.copy(vP).multiplyScalar(-k).sub(v0);
    if (roulis) { q0.setFromAxisAngle(vP, P.sg * roulis); out.A.applyQuaternion(q0); out.q.premultiply(q0); }
    out.A.x += c.x; out.A.y += c.y; out.A.z += c.z;
    return out;
  }
  /** Un point du monde vu du pied (P.out, P.qOut) : vers la pointe, vers le haut, vers l'extérieur (rendu/pied.js). */
  function vuDuPied(P, c, out) {
    vR.set(c.x - P.out.x, c.y - P.out.y, c.z - P.out.z).applyQuaternion(q0.copy(P.qOut).conjugate());
    return out.set(vR.dot(P.f), vR.y, vR.dot(P.l) * P.sg);
  }
  /** Un point de la chaussure (repère du pied), dans le monde. */
  const chaussure = (P, a, out) => out.copy(P.f).multiplyScalar(a.x).addScaledVector(Y, a.y).addScaledVector(P.l, a.z * P.sg).applyQuaternion(P.qOut).add(P.out);
  /** La vitesse du pied sur son trajet (monde), pour savoir où il sera au contact. */
  function vitesseDuPied(P, ctx, dt) {
    if (dt > 0 && !ctx.saut) { v1.copy(P.out).sub(P.base).multiplyScalar(1 / dt); const l = v1.length(); if (l > 16) v1.multiplyScalar(16 / l); P.vb.lerp(v1, 1 - Math.exp(-dt / 0.02)); } else P.vb.set(0, 0, 0);
    P.base.copy(P.out);
  }
  /**
   * Le pied à la balle : un écart ajouté au trajet du pas (ou du geste), jamais à sa place. Avant le contact, l'écart vise
   * l'endroit où le trajet aura mené le pied à cet instant : le pied y arrive avec sa vitesse, il ne freine pas devant la
   * balle ; après, l'écart s'efface et le pied poursuit son mouvement (l'accompagnement de la passe et de la frappe).
   */
  function toucher(P, ctx, C, y0, dt) {
    vitesseDuPied(P, ctx, dt);
    if (unGeste(P, ctx, C, y0, dt)) return;
    const vers = P.veutTouche && ctx.rayon > 0;
    if (vers) rendreEcart(P); // (31/12, lot 63)
    // (un écart encore en cours — le contact d'avant — s'efface pendant que le nouveau monte : pas de saut)
    if (vers !== P.enTouche) {
      P.enTouche = vers; P.off0.copy(P.cur); P.oL = P.cL; P.oT = P.cT; P.oR = P.cR; P.offT = 0;
      // (31/12) une touche annoncée trop tard : le pied a traversé un mètre en 0,05 s pour y être. Cette vitesse-là s'arrête à la balle : gardée
      // comme élan (32 m/s, une fois), elle emportait la jambe, tendue, à hauteur de hanche. L'écart, lui, s'efface à PAS.rend m/s au plus
      if (!vers) { v1.copy(ctx.dir).multiplyScalar(ctx.vitesse); v2.copy(P.vA).sub(v1); const l = v2.length(); if (l > PAS.lache) P.vA.copy(v1).addScaledVector(v2, PAS.lache / l); P.apres = Math.max(P.apres, P.off0.length() / PAS.rend); }
    }
    P.offT += dt;
    const k = P.sol || ctx.saut ? 0 : 1 - lisse(P.offT / (vers ? 0.1 : P.apres)); // (posé : l'écart est dans sa place)
    if (k <= 0 && !vers) { P.fouet = null; P.offT = 1; P.wC = 0; P.cL = P.cT = P.cR = P.oL = P.oT = P.oR = 0; P.cur.set(0, 0, 0); P.off0.set(0, 0, 0); return; }
    P.cur.copy(P.off0).multiplyScalar(k); P.cL = P.oL * k; P.cT = P.oT * k; P.cR = P.oR * k;
    if (vers) {
      P.apres = C.apres;
      // (un contact annoncé trop tard : le pied y va en 0,05 s, il ne saute pas)
      const w = P.wC = Math.min(lisse(1 - Math.max(0, C.tau) / C.avant), P.wC + dt / 0.05);
      poseContact(P, C.surface, C.b, C.d.x, C.d.z, ctx.rayon, ctx.cap, but);
      // (la portée : la hanche, la jambe tendue, le bassin qui descend ; la semelle au-dessus de l'herbe)
      v3.copy(but.A).sub(P.H); const lm = (P.lc + P.lt) * 0.995 + 0.05, D = v3.length(); if (D > lm) but.A.copy(P.H).addScaledVector(v3, lm / D);
      if (C.vif) {
        // (l'élan : de l'autre côté de la balle à mi-temps, contre elle à la fin, avec sa vitesse)
        const V = P.fouet = VIF[C.surface] ?? VIF.interieur, r = clamp(C.tau / C.avant, 0, 1), a = 4 * r * (1 - r);
        const rec = V.recul * a * (0.4 + 0.6 * P.fk);
        but.A.x -= C.d.x * rec; but.A.z -= C.d.z * rec; but.A.y += V.par * a * r * 1.4;
        P.fT = 0; P.fx = C.d.x; P.fz = C.d.z; P.fk = 1 - 0.85 * lisse((ctx.vitesse - 1.8) / 2.4);
      } else P.fouet = null;
      const b = bas(P, but.A, but.q) - y0; if (b < 0.01) but.A.y += 0.01 - b;
      v2.copy(P.vb).multiplyScalar(Math.max(0, Math.min(C.tau, 0.1))); const l = v2.length(); if (l > 0.45) v2.multiplyScalar(0.45 / l);
      v3.copy(but.A).sub(P.out).sub(v2); P.cur.lerp(v3, w);
      P.cL += (angle(but.lacet - P.lv) - P.cL) * w; P.cT += (angle(but.tangage - P.tv) - P.cT) * w; P.cR += (1 - P.cR) * w;
      diag.contact = w;
    } else {
      P.wC = 0; P.butee = 0;
      const V = P.sol || ctx.saut ? (P.fouet = null) : P.fouet;
      if (V) {
        // (l'accompagnement, dans le monde : de l'endroit du contact, vers où la balle est partie, à la vitesse du pied qui s'amortit ;
        // puis la foulée reprend cette jambe)
        if (P.fT === 0) P.fP.copy(P.prec);
        P.fT += dt; const w = 1 - lisse((P.fT - V.tient) / V.rend), l = V.suite * V.amorti * (1 - Math.exp(-P.fT / V.amorti)), h = lisse(P.fT / 0.13) * P.fk;
        if (w <= 0) P.fouet = null;
        v3.copy(P.fP); v3.x += P.fx * l; v3.z += P.fz * l; v3.y += V.haut * h;
        v2.copy(v3).sub(P.H); const lm = (P.lc + P.lt) * 0.97, D = v2.length(); if (D > lm) v3.copy(P.H).addScaledVector(v2, lm / D);
        P.cur.copy(v3).sub(P.out).multiplyScalar(w); P.cL = P.oL * w; P.cR = P.oR * w; P.cT = (P.oT + V.tangage * DEG * h) * w;
      }
    }
    P.out.add(P.cur); composer(P, P.lv + P.cL, P.tv + P.cT, P.kR * (1 - P.cR), P.qOut);
    const b = bas(P, P.out, P.qOut) - y0; if (b < 0.004) P.out.y += 0.004 - b;
  }
  /** Le point, dt plus loin, de la courbe qui va de p (à la vitesse v) à q (à la vitesse w) en T : la plus douce qui le fasse. */
  function versPoint(p, v, q, w, T, dt, out) {
    const u = Math.min(1, dt / T), n = 1 - u;
    return out.set(0, 0, 0).addScaledVector(p, (1 + 2 * u) * n * n).addScaledVector(v, u * n * n * T).addScaledVector(q, u * u * (3 - 2 * u)).addScaledVector(w, -u * u * n * T);
  }
  /**
   * (31/12, lot 61) Aller à la balle, la toucher, se poser : un seul geste. De là où le pied est, à la vitesse qu'il a, la courbe la plus douce qui
   * passe par la balle à l'instant du contact et finit où ce pas l'aurait posé (P.pl) ; refaite à chaque image, elle suit la balle et le corps sans
   * sursaut. Repris, plus bas (degager), par la même correction qui l'écarte du ballon : une seule fois par image, pas deux, sinon son repère tourne
   * deux fois trop vite et le pied repart d'un coup. Un pied posé, en l'air (ctx.saut), ou une touche « vive » (une passe, un tir : VIF) gardent
   * l'ancien trajet (toucher, plus bas) : cette fonction ne traite que la touche ordinaire de conduite, de contrôle ou de prise.
   */
  function unGeste(P, ctx, C, y0, dt) {
    const G = (P.ge ??= { oui: false, haut: false, t: 0, n: 0, d: 0, L: 0, T: 0, R: 0, pl: V(), m: V(), img: -2 });
    if (!(dt > 0) || ctx.saut || P.sol || (C && C.vif && P.veutTouche) || P.elanOk === false) { G.oui = false; return false; }
    // (une fiche, dessinée, a pu passer entre-temps sans jamais appeler cette fonction : son état n'est plus à jour, on repart de zéro)
    if (G.oui && G.img !== image - 1) G.oui = false;
    const base = (P.geB ??= V()).copy(P.out); // (la place du pas ordinaire, avant que ce geste n'y touche : l'écart se mesure depuis elle)
    const vers = P.veutTouche && ctx.rayon > 0 && C.tau > -0.5 * dt;
    if (vers || G.oui) rendreEcart(P); // (31/12, lot 63 : la courbe part de là où on voit le pied)
    if (vers) {
      if (P.plVu !== image) { G.oui = false; return false; }
      const w = P.wC = Math.min(lisse(1 - Math.max(0, C.tau) / C.avant), P.wC + dt / 0.05), T = Math.max(dt, C.tau + dt);
      if (!G.oui || G.n >= 0) { P.oL = P.cL; P.oT = P.cT; P.oR = P.cR; G.n = -1; G.d = 0; }
      G.d += dt; { const k = 1 - lisse(G.d / 0.1); P.cL = P.oL * k; P.cT = P.oT * k; P.cR = P.oR * k; }
      poseContact(P, C.surface, C.b, C.d.x, C.d.z, ctx.rayon, ctx.cap, but);
      v0.copy(P.H).addScaledVector(ctx.dir, ctx.vitesse * Math.max(0, C.tau)); // (la hanche, là où elle sera)
      v3.copy(but.A).sub(v0); const lm = (P.lc + P.lt) * 0.995 + 0.05, D = v3.length(); if (D > lm) but.A.copy(v0).addScaledVector(v3, lm / D);
      // (appelé trop tard pour y être : il va vers elle, sans dépasser PAS.versBalle)
      v4.copy(P.prec).addScaledVector(ctx.dir, ctx.vitesse * T); v3.copy(but.A).sub(v4); { const d = v3.length(), l = PAS.versBalle * T; if (d > l) but.A.copy(v4).addScaledVector(v3, l / d); }
      const b0 = bas(P, but.A, but.q) - y0; if (b0 < 0.01) but.A.y += 0.01 - b0;
      // (après la balle, il lui reste h2 pour se poser ; trop peu, il se pose plus près d'elle)
      const h2 = Math.max(0.09, P.plT - C.tau), pl = v4.copy(P.pl).sub(but.A); pl.y = 0; { const l = pl.length(), m = 3.2 * h2; if (l > m) pl.multiplyScalar(m / l); }
      G.pl.copy(but.A).add(pl); G.pl.y = P.pl.y;
      // la vitesse à la balle : celle qui rend la courbe continue jusqu'à la force
      G.m.copy(G.pl).sub(but.A).multiplyScalar(3 / (h2 * h2)); v3.copy(but.A).sub(P.prec); G.m.addScaledVector(v3, 3 / (T * T)).addScaledVector(P.vA, -1 / T).multiplyScalar(0.5 / (1 / T + 1 / h2)); G.m.y = 0;
      { const l = G.m.length(); if (l > 9) G.m.multiplyScalar(9 / l); }
      versPoint(P.prec, P.vA, but.A, G.m, T, dt, v2);
      P.out.copy(v2); degager(P, ctx, C, y0, dt); v2.copy(P.out); // (une fois, avant l'élan : la correction de plus bas n'y ajoute plus rien)
      G.oui = true; G.img = image; G.t = C.tau + h2; G.haut = C.surface === 'semelle';
      P.cL += (angle(but.lacet - P.lv) - P.cL) * w; P.cT += (angle(but.tangage - P.tv) - P.cT) * w; P.cR += (1 - P.cR) * w; G.L = P.cL; G.T = P.cT; G.R = P.cR; G.n = -1;
      diag.contact = w; P.enTouche = true; P.offT = 0; P.apres = C.apres; P.fouet = null;
    } else if (G.oui) {
      // la balle est partie : il va se poser
      G.img = image;
      G.t -= dt; G.n = Math.max(0, G.n) + dt; P.wC = 0; P.enTouche = false;
      if (G.t <= 0) { G.oui = false; P.off0.copy(P.cur); P.oL = P.cL; P.oT = P.cT; P.oR = P.cR; P.offT = 0; return false; }
      versPoint(P.prec, P.vA, G.pl, v0.set(0, 0, 0), G.t + dt, dt, v2);
      P.out.copy(v2); if (!(P.file > 0)) degager(P, ctx, C ?? null, y0, dt, G.haut); v2.copy(P.out); // (31/12, lot 64 : la semelle quitte la balle par le haut, elle ne la contourne pas d'un bond)
      const k = 1 - lisse(G.n / P.apres); P.cL = G.L * k; P.cT = G.T * k; P.cR = G.R * k;
    } else return false;
    P.cur.copy(v2).sub(base); P.off0.copy(P.cur); // (rendu à toucher, plus bas, si ce geste s'arrête en route : pas de saut)
    P.out.copy(v2); composer(P, P.lv + P.cL, P.tv + P.cT, P.kR * (1 - P.cR), P.qOut);
    const b1 = bas(P, P.out, P.qOut) - y0; if (b1 < 0.004) P.out.y += 0.004 - b1;
    return true;
  }
  /**
   * Hors du contact, le pied reste hors de la balle : il en fait le tour. Le côté par où il l'évite (P.nA, un angle dans le
   * plan du sol) est gardé d'une image à l'autre et tourne à 900° par seconde au plus : un pied dont le trajet passe par le
   * milieu de la balle la contourne, il ne saute pas d'un bord à l'autre. Quand il va la toucher, il la contourne vers le côté
   * d'où il la pousse ; la semelle, elle, passe par-dessus.
   * enjambe (22/12, les passes et les frappes) : un pied qui arrive plus haut que le milieu de la balle passe par-dessus, au plus
   * court. En faire le tour lui demandait un détour de 27 cm, que la jambe n'avait pas : le pied d'appui d'une frappe lancée la
   * traversait.
   */
  function degager(P, ctx, C, y0, dt, enjambe = false) {
    const c = ctx.balle, L0 = ctx.rayon - 0.006;
    P.nT += dt; if (P.nT > 0.08) P.nOk = false;
    if (c.y > 1.2) return;
    const dx0 = P.out.x - c.x, dz0 = P.out.z - c.z; if (dx0 * dx0 + dz0 * dz0 > 0.5) return;
    if (P.veutTouche && C.surface === 'semelle') {
      // (22/12) elle monte avant d'arriver au-dessus : une cloche plus large que la balle, qui se resserre sur elle au contact
      const monte = dessusDe(P, c, L0, L0 + 0.1 * clamp(C.tau / 0.06, 0, 1));
      if (monte > 0) P.out.y += Math.min(9 * dt, monte);
      return;
    }
    for (let n = 0; n < 4; n++) {
      // le point de la chaussure le plus près du centre du ballon
      vuDuPied(P, c, v0); if (peauPres(v0.x, v0.y, v0.z, v1) >= L0) break;
      chaussure(P, v1, v3).sub(c);
      const qh2 = v3.x * v3.x + v3.z * v3.z;
      if (enjambe && v3.y > 0) {
        // (un peu plus vers le haut que le plus court : au milieu de la balle, il monte au lieu d'hésiter entre deux bords)
        // (31/12, lot 63 : de plus en plus, en y entrant ; dès le premier millimètre, il sautait de 13 cm en une image)
        P.nOk = false; v2.copy(v3); v2.y += Math.min(0.08, 2 * v3.y) * Math.min(1, (L0 - v3.length()) / 0.03); v2.multiplyScalar(L0 / (v2.length() || 1)); P.out.add(v2).sub(v3);
        continue;
      }
      if (n === 0 || !P.nOk) {
        const vise = P.veutTouche ? Math.atan2(-C.d.x, -C.d.z) : qh2 > 0.0009 ? Math.atan2(v3.x, v3.z) : null;
        if (!P.nOk) P.nA = qh2 > 0.0009 ? Math.atan2(v3.x, v3.z) : vise ?? P.lv + P.eps + P.sg * Math.PI / 2;
        else if (vise != null) { const m = (P.veutTouche ? 26 : 15.7) * dt; P.nA = angle(P.nA + clamp(angle(vise - P.nA), -m, m)); }
        P.nOk = true; P.nT = 0;
      }
      const sx = Math.sin(P.nA), sz = Math.cos(P.nA), qn = v3.x * sx + v3.z * sz;
      const k = -qn + Math.sqrt(Math.max(0, qn * qn - qh2 + L0 * L0 - v3.y * v3.y));
      P.out.x += sx * k; P.out.z += sz * k;
    }
    const b = bas(P, P.out, P.qOut) - y0; if (b < 0) P.out.y -= b;
  }
  /** De combien monter ce pied (P.out, P.qOut) pour qu'il soit au-dessus de la balle c (m ; 0 : il y est) : une cloche haute de L0, large de L1. */
  function dessusDe(P, c, L0, L1) {
    let monte = 0;
    peau((x, y, z) => { chaussure(P, v1.set(x, y, z), v3).sub(c); const h2 = v3.x * v3.x + v3.z * v3.z; if (h2 < L1 * L1) monte = Math.max(monte, L0 * Math.sqrt(1 - h2 / (L1 * L1)) - v3.y); });
    return monte;
  }
  /** (22/12) De combien ce pied (P.out, P.qOut) doit reculer sur le chemin (dx, dz) de la balle c pour ne plus être dedans (m ; 0 : il n'y est pas). */
  function recul(P, c, rayon, dx, dz) {
    vuDuPied(P, c, v0); vN.set(dx, 0, dz).applyQuaternion(q0);
    return sortie(v0.x, v0.y, v0.z, vN.dot(P.f), vN.y, vN.dot(P.l) * P.sg, rayon - 0.004);
  }
  /** (22/12) Le pied d'appui d'une passe ou d'une frappe se pose à côté de l'endroit où l'autre va jouer la balle, pas dedans. */
  function appuiLibre(P, C, rayon, part) {
    const dx = P.out.x - C.b.x, dz = P.out.z - C.b.z, besoin = rayon + 0.11;
    if (Math.abs(dx * C.d.x + dz * C.d.z) > besoin + 0.12) return;
    // (de côté par rapport au départ de la balle : à gauche pour le pied gauche)
    const lat = (dx * C.d.z - dz * C.d.x) * P.sg, m = clamp(besoin - lat, 0, 0.16) * part * P.sg;
    P.out.x += C.d.z * m; P.out.z -= C.d.x * m;
  }
  /**
   * (22/12) Une talonnade en course part derrière lui, là où l'autre jambe traîne encore : elle s'écarte de son chemin (12 cm au
   * plus), le temps que la balle passe.
   */
  function laisserPasser(P, C, ctx, dt) {
    let m = 0;
    if (C?.vif && C.surface === 'talon' && C.pied !== P.i && C.tau > -0.09 && ctx.rayon > 0) {
      const dx = P.out.x - C.b.x, dz = P.out.z - C.b.z, cote = P.sg * (Math.cos(ctx.cap) * C.d.z + Math.sin(ctx.cap) * C.d.x) < 0 ? -1 : 1;
      m = clamp(ctx.rayon + 0.085 - (dx * C.d.z - dz * C.d.x) * cote, 0, 0.12) * lisse(1 - C.tau / 0.13); P.ecx = C.d.z * cote; P.ecz = -C.d.x * cote;
    }
    P.ec += clamp(m - P.ec, -1.2 * dt, 2.4 * dt);
    P.out.x += P.ecx * P.ec; P.out.z += P.ecz * P.ec;
  }
  /**
   * (26/12, LIGNE) La ligne sur laquelle il avance : son bassin (x, z), où il va (px, pz ; presque arrêté, devant lui, ou derrière lui s'il
   * recule), et de quel côté de cette ligne est sa jambe gauche (nx, nz) ; de ses hanches, la gauche (gx, gz) ; biais : à quel point il file de
   * côté (0 à 1) ; w : la vitesse à laquelle son corps tourne ; lent : 1 presque arrêté.
   */
  const Li = { x: 0, z: 0, px: 0, pz: 1, nx: 1, nz: 0, gx: 1, gz: 0, biais: 0, cap: null, w: 0, lent: 0 };
  function suivreLigne(ctx, ux, uz, s, dt) {
    if (Li.cap == null || ctx.saut || !(dt > 0)) Li.w = 0; else Li.w += (clamp(angle(ctx.cap - Li.cap) / dt, -10, 10) - Li.w) * (1 - Math.exp(-dt / 0.03));
    Li.cap = ctx.cap; Li.lent = 1 - lisse((s - 0.8) / 0.8);
    const [a, b] = pieds, lx = a.H.x - b.H.x, lz = a.H.z - b.H.z, l = Math.hypot(lx, lz) || 1, gx = lx / l, gz = lz / l;
    Li.x = (a.H.x + b.H.x) / 2; Li.z = (a.H.z + b.H.z) / 2; Li.gx = gx; Li.gz = gz;
    // (31/12 : une ligne n'a pas de sens. Il repartait en arrière d'un petit pas, elle se renversait, et la gauche passait à droite)
    const v = lisse((s - LIGNE.va[0]) / LIGNE.va[1]), k = uz * gx - ux * gz < 0 ? -v : v, px = ux * k - gz * (1 - v), pz = uz * k + gx * (1 - v), n = Math.hypot(px, pz) || 1;
    Li.px = px / n; Li.pz = pz / n; Li.nx = Li.pz; Li.nz = -Li.px;
    const c = Li.pz * gx - Li.px * gz; Li.biais = 1 - c * c;
  }
  /** Un ressort qui ne dépasse pas : de x, à la vitesse v, vers but, à w (rad/s), en dt. Rend x ; la vitesse est dans Re.v. */
  const Re = { v: 0 }, ressort = (x, v, but, w, dt) => { const d = x - but, k = (v + w * d) * dt, e = Math.exp(-w * dt); Re.v = (v - w * k) * e; return but + (d + k) * e; };
  /** (31/12) La place où se posera ce pied, vue de sa hanche (x, z) : un ressort, qui part d'où elle est quand il quitte l'herbe. */
  function placer(P, x, z, dt) {
    const D = P.place;
    if (P.tAir <= dt || D.vu !== image - 1) { D.x = x; D.z = z; D.vx = D.vz = 0; D.vu = image; return D; }
    D.vu = image;
    D.x = ressort(D.x, D.vx, x, EQUILIBRE.place, dt); D.vx = Re.v; D.z = ressort(D.z, D.vz, z, EQUILIBRE.place, dt); D.vz = Re.v;
    return D;
  }
  /** Un pied en l'air passe à côté de celui qui est posé, et se pose de son côté de la ligne ; presque arrêté, sous sa hanche. rend : il va à la balle, il revient. */
  function contourner(P, O, u, dt, rend) {
    if (P.vuC !== image - 1) { P.cote = false; P.contour = 0; } P.vuC = image; // (un geste entre les deux : tout repart de rien)
    // (le côté pris au départ du pas est gardé jusqu'au bout : filant droit de côté, devant et derrière se valent)
    let nx = Li.nx, nz = Li.nz; if (P.cote && P.cx * nx + P.cz * nz < 0) { nx = -nx; nz = -nz; }
    if (P.cote) { const m = LIGNE.vire * dt, q = clamp(Math.atan2(P.cx * nz - P.cz * nx, P.cx * nx + P.cz * nz), -m, m), cs = Math.cos(q), sn = Math.sin(q); nx = P.cx * cs - P.cz * sn; nz = P.cx * sn + P.cz * cs; }
    else { P.cote = true; P.contourV = 0; P.long = null; }
    P.cx = nx; P.cz = nz; nx *= P.sg; nz *= P.sg;
    const pose = lisse((u - 0.15) / 0.6), la = O.sol ? 1 : lisse((O.u - 0.5) / 0.4); // (la : l'autre porte, ou va se poser)
    let m = (LIGNE.cote - (P.out.x - Li.x) * nx - (P.out.z - Li.z) * nz) * pose;
    if (la > 0) {
      // (de combien il est devant l'autre, le long de la ligne ; et de combien il le sera : le plus près des deux)
      const x = P.out.x - O.out.x, z = P.out.z - O.out.z, a = x * Li.px + z * Li.pz, va = P.long == null || !(dt > 0) ? 0 : clamp((a - P.long) / dt, -12, 12), b = a + va * LIGNE.prevoit;
      const d = (a * b <= 0 ? 0 : Math.min(Math.abs(a), Math.abs(b))) / LIGNE.long, k = 1 - d * d; P.long = a;
      if (k > 0) m = Math.max(m, (LIGNE.passe + LIGNE.biais * Li.biais - x * nx - z * nz) * k * k * la);
    } else P.long = null;
    const but = rend ? 0 : clamp(m, 0, LIGNE.plus);
    P.contour = ressort(P.contour, P.contourV, but, but > P.contour ? LIGNE.suit : LIGNE.rend, dt); P.contourV = Re.v;
    P.out.x += nx * P.contour; P.out.z += nz * P.contour;
    const q = (LIGNE.arret - P.sg * ((P.out.x - Li.x) * Li.gx + (P.out.z - Li.z) * Li.gz)) * Li.lent * pose;
    if (q > 0) { P.out.x += P.sg * Li.gx * q; P.out.z += P.sg * Li.gz * q; }
  }
  /** À petits pas, son corps tourne : la place du pied qui va se poser tourne avec lui, un peu en avance. Le lacet en plus (rad). */
  function devancer(P, u) {
    const th = clamp(Li.w * ((1 - u) * P.duree + LIGNE.avance), -LIGNE.tour, LIGNE.tour) * lisse(u / 0.6), cs = Math.cos(th), sn = Math.sin(th);
    const x = P.out.x - Li.x, z = P.out.z - Li.z;
    P.out.x = Li.x + x * cs + z * sn; P.out.z = Li.z + z * cs - x * sn;
    return th;
  }
  const Je = { k: [V(), V()], n: [V(), V()], g: [V(), V()], r: V(), a: V(), b: V(), t: [0, 0], u: 0, tu: 1 };
  /** Le genou de la jambe i, là où la cinématique inverse le mettra (avec sa direction de l'image d'avant), et ce qu'il fait (g) quand il tourne d'un radian autour de la jambe. */
  function genouPrevu(P) {
    const n = Je.n[P.i].copy(P.out).sub(P.H), D = clamp(n.length(), Math.abs(P.lc - P.lt) + 0.02, (P.lc + P.lt) * 0.999); n.normalize();
    const cA = clamp((P.lc * P.lc + D * D - P.lt * P.lt) / (2 * P.lc * D), -1, 1), sA = Math.sqrt(1 - cA * cA), d = P.dirN ?? P.dirG, k = Je.k[P.i];
    k.copy(d).addScaledVector(n, -d.dot(n)).normalize(); Je.g[P.i].crossVectors(n, k).multiplyScalar(P.lc * sA);
    k.multiplyScalar(P.lc * sA).addScaledVector(n, P.lc * cA).add(P.H);
  }
  /** Où deux segments sont le plus près l'un de l'autre : la part de chacun (Je.t), et le vecteur du second au premier (Je.r). */
  function plusPres(a0, a1, b0, b1) {
    const u = Je.a.copy(a1).sub(a0), v = Je.b.copy(b1).sub(b0), w = Je.r.copy(a0).sub(b0), a = u.dot(u), e = v.dot(v), f = v.dot(w), c = u.dot(w), b = u.dot(v), n = a * e - b * b;
    let s = n > 1e-9 ? clamp((b * f - c * e) / n, 0, 1) : 0, t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    Je.t[0] = s; Je.t[1] = t; w.addScaledVector(u, s).addScaledVector(v, -t);
  }
  const place4 = [V(), V(), V(), V()];
  /** L'écart qu'il faudra dans h secondes, si chaque pied en l'air et le bassin continuent comme ils vont : le même calcul, un peu plus loin. */
  function ecartPrevu(ctx, dt, h, la, lb, ux, uz) {
    const [A, B] = pieds, r = Je.r, q = place4; let w = 0;
    q[0].copy(A.out); q[1].copy(B.out); q[2].copy(A.H); q[3].copy(B.H);
    for (const P of pieds) { if (!P.sol) P.out.addScaledVector(v0.copy(P.out).sub(P.prec), h / dt); P.H.addScaledVector(ctx.dir, ctx.vitesse * h); }
    genouPrevu(A); genouPrevu(B); plusPres(A.out, Je.k[0], B.out, Je.k[1]);
    const n = r.x * ux + r.z * uz, reste = COTE.libre * COTE.libre - (r.x * r.x + r.y * r.y + r.z * r.z - n * n), but = reste > 0 ? Math.sqrt(reste) - n : 0;
    if (but > 0 && but < 2 * COTE.max) w = Math.min(COTE.max, but / (1 - 0.5 * (la && lb ? (Je.t[0] + Je.t[1]) / 2 : la ? Je.t[0] : Je.t[1])));
    A.out.copy(q[0]); B.out.copy(q[1]); A.H.copy(q[2]); B.H.copy(q[3]);
    return w;
  }
  /**
   * (30/12) Deux jambes ne se rentrent pas dedans. Un pied en l'air passait bien à côté de l'autre (contourner), pas son mollet ni son genou : au pas, au
   * trot, en tournant, un tibia traversait l'autre une vingtaine de fois par minute et par joueur. Le pied en l'air s'écarte ; ce qu'il ne peut pas donner
   * (il va toucher la balle, il se pose, les deux sont posés), les genoux le donnent : ils s'ouvrent autour de la jambe, le pied n'en sait rien.
   * (31/12) Il s'écartait à 6 m/s dès la première image, puis s'arrêtait net : un coup sec de côté, vingt fois par minute et par joueur. Il s'écarte
   * maintenant par un ressort, un peu avant d'en avoir besoin (ecartPrevu).
   */
  function ecarterJambes(FG, dt, ctx) {
    const [A, B] = pieds, L = COTE.libre, libre = (P) => !P.sol && P.wC <= 0.4, la = libre(A), lb = libre(B), r = Je.r;
    let ga = 0, gb = 0, w = 0; Je.tu += dt;
    // (un dribble, une passe, une frappe ont leur chemin écrit autour de la balle : l'écart y poussait le pied dedans ; ils le rendent)
    if (e.libre >= 1 && !FG) {
      genouPrevu(A); genouPrevu(B); plusPres(A.out, Je.k[0], B.out, Je.k[1]);
      const hu = Math.hypot(r.x, r.z), a = Math.atan2(r.x, r.z), ta = Je.t[0], tb = Je.t[1];
      if (Je.tu > 0.08) Je.u = hu > 0.02 ? a : Math.atan2(A.H.x - B.H.x, A.H.z - B.H.z); else if (hu > 0.02) Je.u = angle(Je.u + clamp(angle(a - Je.u), -COTE.tourne * dt, COTE.tourne * dt));
      Je.tu = 0; const ux = Math.sin(Je.u), uz = Math.cos(Je.u);
      const n = r.x * ux + r.z * uz, reste = L * L - (r.x * r.x + r.y * r.y + r.z * r.z - n * n), but = reste > 0 ? Math.sqrt(reste) - n : 0;
      for (const P of pieds) { P.eX = P === A ? ux : -ux; P.eZ = P === A ? uz : -uz; }
      if (but > 0) {
        if (la || lb) w = Math.min(COTE.max, but / (1 - 0.5 * (la && lb ? (ta + tb) / 2 : la ? ta : tb)));
        // (ce que le pied en l'air ne donne pas à cette image : les genoux s'ouvrent)
        const fait = (la ? glisser(A, w * (lb ? 0.5 : 1), dt) * (1 - 0.5 * ta) : 0) + (lb ? glisser(B, w * (la ? 0.5 : 1), dt) * (1 - 0.5 * tb) : 0), manque = but - fait;
        const qa = ta * (Je.g[0].x * ux + Je.g[0].z * uz), qb = -tb * (Je.g[1].x * ux + Je.g[1].z * uz), q = qa * qa + qb * qb;
        if (manque > 0.002) { ga = clamp((manque * qa) / (q + COTE.mou), -COTE.genou, COTE.genou); gb = clamp((manque * qb) / (q + COTE.mou), -COTE.genou, COTE.genou); }
      }
      if ((la || lb) && dt > 0 && !(A.dessus || B.dessus)) for (const h of COTE.prevoit) w = Math.max(w, ecartPrevu(ctx, dt, h, la, lb, ux, uz));
    }
    for (const P of pieds) {
      P.eG += clamp((P === A ? ga : gb) - P.eG, -COTE.ouvre * dt, COTE.ouvre * dt);
      if (P.sol) { P.prec.x += P.hx; P.prec.z += P.hz; P.eK = P.eV = P.hx = P.hz = 0; continue; } // (posé : sa place compte déjà l'écart)
      const hx0 = P.hx, hz0 = P.hz;
      P.eK = glisser(P, P === A ? (la ? w * (lb ? 0.5 : 1) : 0) : lb ? w * (la ? 0.5 : 1) : 0, dt); P.eV = Re.v;
      { const k = P.eK * (1 - lisse(P.wC)) * e.libre; P.hx = P.eX * k; P.hz = P.eZ * k; P.out.x += P.hx; P.out.z += P.hz; }
      if (P.eK > 0.004) sansBalle(P, ctx, dt, hx0, hz0);
    }
  }
  /**
   * (31/12) La balle vient de lui taper la jambe (sim/corps.js, taper) : le pied en l'air le plus près part avec elle, puis reprend son chemin. Comme l'écart
   * des deux jambes, ce recul n'entre pas dans son élan ; s'il se pose entre-temps, il se pose là où il est.
   */
  function cogner(C, ctx) {
    if (e.coupT !== C.t0) {
      const d = (P) => (P.sol ? 9 : Math.hypot(P.out.x - ctx.balle.x, P.out.z - ctx.balle.z)), P = d(pieds[0]) < d(pieds[1]) ? pieds[0] : pieds[1];
      e.coupT = C.t0; e.coupP = d(P) < COUP.pres ? P : null;
    }
    const P = e.coupP; if (!P) return;
    if (P.sol) { e.coupP = null; return; }
    const k = COUP.part * C.f * lisse(C.age / COUP.en[0]) * (1 - lisse((C.age - COUP.en[0]) / COUP.en[1])) * (1 - lisse(P.wC)) * e.libre;
    P.hx += C.d.x * k; P.hz += C.d.z * k; P.out.x += C.d.x * k; P.out.z += C.d.z * k;
  }
  /** (31/12) L'écart ne pousse pas un pied dans la balle : il en rend ce qu'il faut (de quoi rester au bord ; tout, si le pied y était déjà sans lui). */
  function sansBalle(P, ctx, dt, hx0, hz0) {
    const c = ctx.balle, L0 = (ctx.rayon ?? 0) - 0.006; if (!c || L0 <= 0 || c.y > 1.2) return;
    const dx = P.out.x - c.x, dz = P.out.z - c.z; if (dx * dx + dz * dz > 0.2) return;
    vuDuPied(P, c, v0); const avec = peauPres(v0.x, v0.y, v0.z, v1); if (avec >= L0) return;
    P.out.x -= P.hx; P.out.z -= P.hz; vuDuPied(P, c, v0); const sans = peauPres(v0.x, v0.y, v0.z, v1);
    const part = sans > avec + 1e-5 ? clamp((sans - L0) / (sans - avec), 0, 1) : 1;
    P.hx *= part; P.hz *= part;
    // (31/12, lot 63 : il cède à COTE.cede m/s au plus ; ôté d'un coup, il ajoutait 9 cm à ce dont la balle écartait déjà le pied)
    if (dt > 0) { const x = P.hx - hx0, z = P.hz - hz0, l = Math.hypot(x, z), m = COTE.cede * dt; if (l > m) { P.hx = hx0 + (x * m) / l; P.hz = hz0 + (z * m) / l; } }
    P.out.x += P.hx; P.out.z += P.hz;
  }
  /** L'écart du pied en l'air, à cette image, s'il va vers k (sa vitesse, dans Re.v). */
  const glisser = (P, k, dt) => {
    if (P.dessus > 0) { Re.v = 0; return P.eK + clamp(k - P.eK, -COTE.couche[1] * dt, COTE.couche[0] * dt); } // (il enjambe quelqu'un)
    return ressort(P.eK, P.eV, k, k > P.eK ? COTE.vite : COTE.rend, dt);
  };
  /**
   * Le tibia non plus : un pied en l'air passe à côté de la balle, pas la jambe au travers.
   * (22/12) Le côté par où elle l'évite est gardé d'une image à l'autre et tourne à 900° par seconde au plus, comme celui du pied ;
   * l'écart, lui, vient et s'en va en glissant. La balle dans l'axe du tibia, il changeait de côté à chaque image : le pied qui
   * retombait d'un contrôle en l'air tremblait de 25 cm.
   */
  function degagerTibia(P, ctx, dt) {
    const c = ctx.balle, R = ctx.rayon + 0.045;
    P.tT += dt;
    if (P.sol) { P.tK = 0; return; } // (posé : sa place compte déjà l'écart)
    let k = 0;
    if (P.wC <= 0.4 && c.y <= 0.9 && Math.abs(P.out.x - c.x) <= 0.6 && Math.abs(P.out.z - c.z) <= 0.6) {
      // le genou, là où la cinématique inverse le mettra (avec la direction de l'image d'avant)
      v0.copy(P.out).sub(P.H); const D = clamp(v0.length(), Math.abs(P.lc - P.lt) + 0.02, (P.lc + P.lt) * 0.999); v0.normalize();
      const cA = clamp((P.lc * P.lc + D * D - P.lt * P.lt) / (2 * P.lc * D), -1, 1), sA = Math.sqrt(1 - cA * cA);
      v1.copy(P.H).addScaledVector(v0, P.lc * cA).addScaledVector(P.dirG, P.lc * sA);
      v2.copy(v1).sub(P.out); const l2 = v2.lengthSq() || 1, t = clamp(((c.x - P.out.x) * v2.x + (c.y - P.out.y) * v2.y + (c.z - P.out.z) * v2.z) / l2, 0, 1);
      v3.copy(P.out).addScaledVector(v2, t).sub(c);
      const h2 = v3.x * v3.x + v3.z * v3.z, L = R - 0.01;
      if (h2 + v3.y * v3.y < L * L) {
        const net = h2 > 0.0004, a = net ? Math.atan2(v3.x, v3.z) : P.lv + P.sg * Math.PI / 2;
        if (P.tK <= 0 && P.tT > 0.08) P.tA = a;
        else if (net) P.tA = angle(P.tA + clamp(angle(a - P.tA), -15.7 * dt, 15.7 * dt));
        P.tT = 0;
        const qn = v3.x * Math.sin(P.tA) + v3.z * Math.cos(P.tA);
        k = Math.min(0.16, (-qn + Math.sqrt(Math.max(0, qn * qn - h2 + L * L - v3.y * v3.y))) / Math.max(0.4, 1 - t));
      }
    }
    P.tK += clamp(k - P.tK, -2 * dt, 5 * dt);
    if (P.tK <= 0) return;
    const w = P.tK * (1 - lisse(P.wC));
    P.out.x += Math.sin(P.tA) * w; P.out.z += Math.cos(P.tA) * w;
  }

  /** (31/12) La hauteur du dessous du pied i, orteils compris, ses os tels qu'ils sont en ce moment (un corps couché, que rendu/au-sol.js repose sur l'herbe). */
  const vSous = V(), qSous = Q(), orteils = ['left', 'right'].map((c) => { const T = bones.get(`${c}toebase`); return T ? { o: T.obj, inv: T.wq.clone().invert(), y: sol0 - T.wp.y * S } : null; });
  const sous = (i) => {
    const P = pieds[i], T = orteils[i]; P.bout.getWorldPosition(vSous); P.bout.getWorldQuaternion(qSous).multiply(P.inv);
    let y = vSous.y + Math.min(point(P, P.talon, -P.h, qSous, v0).y, point(P, P.avant, -P.h, qSous, v0).y);
    if (T) { T.o.getWorldPosition(vSous); y = Math.min(y, vSous.y + point(P, P.pointe - P.avant, T.y, T.o.getWorldQuaternion(qSous).multiply(T.inv), v0).y); }
    return y;
  };
  return { maj, pieds, diag, etat: e, SURFACES: SURFACES_PIED, poseContact, sous };
}
