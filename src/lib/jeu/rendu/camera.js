// La caméra de la télé (bola-app#26, lot 4), sortie de match.js pour être mesurée par le banc (tools/jeu-banc.ts) :
// sans three ni DOM, des nombres seulement, dans le repère du jeu (x = largeur, z = longueur, y = hauteur ; les Noirs
// attaquent vers -z, la droite de l'écran).
//
// Ce qui ne change pas depuis bola-app#23 : en hauteur dans la tribune, le long du terrain ; une frappe fait reculer le
// cadre pour tenir la balle ET le but visé (et 0,6 s après la ligne) ; au téléphone, le panneau proche reste au-dessus
// de la zone du pouce quand la balle s'en approche ; la célébration est filmée en pied.
//
// Ce qui change (lot 4, « une caméra de télé qui anticipe, rien qui tremble ») :
//   - le cadre vise où VA la balle : balle + vitesse × 0,45 s (avance bornée à 4,5 m en longueur, 2 m en largeur),
//     comme un cadreur qui suit le jeu au lieu de courir derrière ;
//   - ce foyer est tenu par un ressort critique (second ordre, sans dépassement) : une balle déviée, un rebond, une
//     passe qui part ne donnent plus de cassure de vitesse au cadre (le filtre du premier ordre d'avant en donnait une à
//     chaque changement brusque de cible) ; aucun bruit, aucune secousse, nulle part ;
//   - un duel près d'un but (porteur pressé à moins de 2 m, à moins de 8 m de la ligne) resserre le cadre de 8 %, par le
//     même genre de ressort.
//   - la place et le regard de la caméra suivent eux aussi par des ressorts critiques (avant : un filtre du premier
//     ordre, dont la vitesse cassait à chaque changement de cible) ; la vitesse de la balle qui sert à viser est
//     lissée sur 0,2 s ; le retard propre au ressort (2v/ω) est rattrapé dans la visée.
//   - (22/12, Bola : « qu'on suive le ballon […] vers le corner, on voit pas le ballon ») le ballon reste dans une fenêtre de
//     l'écran, au-dessus des pouces et loin des bords ; le joueur qu'on tient et le point de chute d'une balle en l'air aussi :
//     la caméra glisse le long du terrain, penche, et recule d'un tiers au plus (tenirReperes).
//     Mesuré sur des matchs entiers, format par format : tools/jeu-banc.ts, « Le ballon à l'image ».
//   - (23/12, Bola : « des animations similaires à FC Mobile et à FIFA ») la fête du but : une caméra posée près du sol là où le buteur
//     va finir sa course (sim/fete.js choisit l'endroit) ; elle l'attend, le cadreur le suit des yeux et règle son zoom pour qu'il garde sa
//     taille, puis elle glisse vers lui pendant que les autres arrivent (FETE_TELE).
//   - (24/12, « un jeu triple A ») le coup franc devant un mur : une coupe, et elle est derrière le tireur ; la balle, le mur, le gardien et le
//     but dans la même image, pendant qu'on vise et pendant que la balle vole (COUP_FRANC_TELE). Le stick suit : match.js, versJeu.
//   - (25/12, « regarde tout ce qui ne fait pas naturel ») celui qui va recevoir la passe : au téléphone, une passe sur cinq, il commençait
//     à jouer hors de l'écran, une demi-seconde. La caméra part vers lui dès l'appui, plus vite s'il est hors de l'image (quiSuivre), et
//     garde celui à qui la passe irait (E.cible) ; de l'autre côté du terrain, elle montre la pelouse, pas le parc (FENETRES, ciel).
//     Seize matchs au pouce, 844 × 390 : le joueur tenu hors de l'image 67 s avant, 19 s après.
//   - (25/12, à côté de FC Mobile, le même corner) le corner : l'image coupe, chacun est à sa place, et elle est derrière le tireur, plus haut que lui
//     (CORNER_TELE) ; la balle frappée, elle revient en tribune, déjà ouverte sur la balle et le second poteau.
// Le reste (place de la caméra, recul pour le but, panneau du téléphone) est la même géométrie que bola-app#23.
import { vueCorner } from '../sim/arrets.js';
import { BX, BZ, LB, LX } from '../sim/constantes.js';
import { BARRE, barreDevant } from '../sim/fete.js';
import { estFrappe } from '../sim/gestes.js';
import { MUR, vueTireur } from '../sim/mur.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Un ressort critique sur une valeur (x, v) vers la cible c, de pulsation w, pas dt : exact, stable, sans dépassement. */
const VITESSE = { x: 'xv', y: 'yv', z: 'zv' };
const AXES = ['x', 'y', 'z'];
export function ressortCritique(r, k, c, w, dt, aMax = Infinity, sMax = Infinity) {
  const kv = VITESSE[k] ?? k + 'v';
  const x = r[k], v = r[kv] ?? 0;
  const e = Math.exp(-w * dt), d = x - c;
  const j = (v + w * d) * dt;
  r[k] = c + (d + j) * e;
  r[kv] = (v - w * j) * e;
  // (22/12) aMax : jamais plus d'accélération que ça (m/s²), même quand la cible saute ; sMax : ni de saut d'accélération
  // (m/s² par 1/60 s) quand la balle change de sens d'un coup
  if (aMax === Infinity) return;
  const a = (r[kv] - v) / dt, ka = k + 'a', a0 = r[ka] ?? 0, s = sMax * dt * 60;
  const b = clamp(clamp(a, -aMax, aMax), a0 - s, a0 + s);
  r[ka] = b;
  r[kv] = v + b * dt; r[k] = x + (v + r[kv]) * 0.5 * dt;
}

export const CAMERA_TELE = {
  avance: 0.45,       // s : où sera la balle (net, une fois le retard des ressorts rattrapé)
  avanceZ: 6, avanceX: 2.5, // m : la visée devant la balle au plus
  w: 3.2, wTir: 6.5,  // pulsations du ressort du foyer (s⁻¹)
  // (bola-app#32 : wCadreTir 6 → 5 ; les frappes partent plus vite et plus souvent, le cadre qui recule pour tenir le but
  // donnait un saut d'accélération de 24 m/s² par image, au-delà du seuil de 20 : plus doux, 8)
  wCadre: 4.5, wCadreTir: 5, wFace: 3, // pulsations des ressorts de la place et du regard de la caméra
  lisse: 0.2,         // s : la vitesse de la balle est lissée avant de servir à viser (un rebond ne fait pas sursauter)
  serre: 0.92,        // le cadre au duel près d'un but
  aMax: 70,           // m/s² : l'accélération du cadre au plus
  sMax: 28,           // m/s² par 1/60 s : le saut de cette accélération au plus
};

// (22/12, Bola : « une réelle passe sur le ballon […] sa taille selon les écrans et aussi la taille des joueurs […] si c'est bien en
// proportion ») Le cadre se mesure en mètres de terrain vus, pas en mètres de recul : un écran large et bas (un téléphone
// couché) et un écran presque carré (une tablette) n'ont pas besoin de la même distance. Avant : 26 m vus presque partout en
// largeur, un joueur ne faisait qu'un dixième de l'écran. Maintenant : 22 m sur un ordinateur ou un téléphone couché, 19 sur
// une tablette ; moins encore sur un petit téléphone, pour qu'un mètre y fasse au moins 35 points. Presque autant de partenaires
// restent à l'image (huit à neuf sur dix), parce que la caméra vise un peu plus près d'elle.
/** La largeur de terrain vue au milieu de l'image (m) : aspect = largeur / hauteur ; px : la largeur de l'écran (points), si on la connaît. */
export function largeurVue(aspect, px = 1e9) {
  return Math.max(18, Math.min(19 + 3 * smooth(aspect, 1.33, 1.75) + smooth(aspect, 2, 2.5), px / 35.5));
}
const TAN17 = Math.tan((17 * Math.PI) / 180);
/**
 * La taille affichée du ballon, en fois sa vraie taille, pour un écran de l × h points : douze points de large, au moins un
 * cinquième de plus que nature, jamais plus des deux cinquièmes (le cinquième d'un joueur). Mesuré sur la vidéo de FC Mobile de
 * Sabri : le ballon y fait 17 % de la hauteur d'un joueur ; le nôtre, à sa vraie taille, 12 %, six points sur un téléphone.
 * L'affichage seul change : la physique, les contacts et le jeu en ligne gardent le vrai ballon (11 cm), et les pieds visent la
 * surface du ballon affiché (rendu/etat.js, rayon et dy).
 */
export function tailleBallon(l, h) {
  const m = l > h ? l / largeurVue(l / h, l) : h / 21.6; // les points d'un mètre, au milieu de l'image
  return clamp(12 / (0.22 * m), 1.2, 1.42);
}

/**
 * Les fenêtres où chaque repère doit rester, en parts de demi-écran depuis le centre : x (de chaque côté), xb (de chaque côté,
 * quand il est bas : les pouces tiennent les coins), haut, bas. ballon : bien en vue ; chute : là où une balle en l'air
 * retombe ; moi : le joueur que l'humain tient, ou va tenir (il suffit qu'il soit à l'écran) ; cible : celui à qui irait sa passe. doigt : les
 * commandes au doigt sont à l'écran. ciel : (25/12) la ligne de touche d'en face ne descend pas plus bas que ça. Sur la vidéo de FC Mobile de
 * Sabri, elle reste dans le haut de l'image (15 à 20 % de sa hauteur) ; la nôtre descendait à 41 % quand le jeu passait de l'autre côté :
 * un bon tiers d'image de parc, et les partenaires du côté proche sous le bas de l'écran. À 26 %, les gens derrière la barrière se voient encore.
 * arret et fond : (25/12) une balle arrêtée. Au corner du côté de la caméra, le ballon restait au tiers bas de l'image, au-dessus d'une bande de
 * trottoir vide, et ceux qui attendent devant le but étaient sous le tableau du score. Le ballon peut descendre jusqu'à arret, entre les
 * deux pouces (et assez loin des boutons pour que le tireur ne soit pas dessous), et eux (fond) restent sous le tableau (dans le coin depuis,
 * au doigt : app/jouer/page.tsx ; sa hauteur est la même).
 */
const FENETRES = {
  paysageDoigt: { ciel: 0.48, arret: { xb: 0.39, bas: -0.5 }, fond: { x: 0.82, xb: 0.42, haut: 0.64, bas: -0.5 }, ballon: { x: 0.78, xb: 0.45, haut: 0.8, bas: -0.24 }, chute: { x: 0.82, xb: 0.42, haut: 0.84, bas: -0.5 }, moi: { x: 0.9, xb: 0.62, haut: 0.86, bas: -0.74 }, cible: { x: 0.92, xb: 0.8, haut: 0.88, bas: -0.8 } },
  paysage: { ciel: 0.46, ballon: { x: 0.84, xb: 0.8, haut: 0.82, bas: -0.46 }, chute: { x: 0.86, xb: 0.86, haut: 0.84, bas: -0.78 }, moi: { x: 0.92, xb: 0.92, haut: 0.88, bas: -0.86 }, cible: { x: 0.94, xb: 0.94, haut: 0.88, bas: -0.86 } },
  portrait: { ciel: -9, ballon: { x: 0.76, xb: 0.76, haut: 0.7, bas: -0.42 }, chute: { x: 0.8, xb: 0.8, haut: 0.76, bas: -0.46 }, moi: { x: 0.88, xb: 0.88, haut: 0.8, bas: -0.5 }, cible: { x: 0.9, xb: 0.9, haut: 0.84, bas: -0.56 } },
};
const RECUL = 1.32; // la caméra recule au plus d'un tiers pour tenir tout le monde
const RECUL_CIBLE = 1.15; // (25/12) et d'un septième au plus pour celui à qui irait la passe
const RECUL_ARRET = 1.5; // (25/12) balle arrêtée, un téléphone très allongé (la barre du navigateur prend un huitième de sa hauteur) : de moitié

/**
 * La caméra de la fête : w, le cadreur qui le suit ; large et debout, les mètres vus en hauteur pendant sa course et l'angle le plus serré du
 * zoom (deg), et tete, où est le haut de sa tête (part de demi-écran au-dessus du milieu : son nom et le score tiennent au-dessus) ; avance : de combien elle se rapproche quand il s'est arrêté (part de la distance), et tourne : de combien elle tourne autour
 * de lui (rad), en s secondes ; tiers : sa place à droite du milieu, en part de demi-écran (en largeur : sa carte est à gauche).
 */
export const FETE_TELE = { w: 8, wZoom: 3.4, large: { voit: 3.1, serre: 15, tete: 0.5 }, debout: { voit: 4.3, serre: 24, tete: 0.4 }, avance: 0.1, tourne: 0.13, s: 2.7, tiers: 0.4, suit: 0.42 };
/** (24/12) Vue de côté (la roue, le salto, le saut qui se retourne), elle file à côté de lui ; la barque : toute la rangée dans l'image, lui devant, à droite. */
export const CADRES_FETE = {
  cote: { ...FETE_TELE, suit: 0.66, droite: true },
  bas: { ...FETE_TELE, large: { ...FETE_TELE.large, tete: 0.22 }, droite: true }, // (couché : lui au milieu de la hauteur, moins d'herbe vide, et la tête des siens debout reste dans l'image)
  // (25/12) à deux : de côté pendant qu'ils se rejoignent ; porté, il est plus haut qu'un joueur debout, le poing plus haut encore
  duo: { ...FETE_TELE, large: { voit: 3.5, serre: 15, tete: 0.42 }, debout: { voit: 4.6, serre: 24, tete: 0.34 }, tiers: 0.32, suit: 0.6, droite: true },
  ligne: { large: { voit: 2.55, serre: 14, tete: 0.42 }, debout: { voit: 4.6, serre: 24, tete: 0.36 }, avance: 0.08, tourne: 0.1, tiers: 0.24, suit: 0.42 },
  // (25/12) la photo : le buteur un genou à terre, les trois autres debout derrière lui, tous en pied (haut : la hauteur qu'elle garde même
  // quand il s'agenouille avant eux ; tete : lui est devant, ses pieds descendent dans l'image, les têtes remontent d'autant)
  photo: { large: { voit: 2.6, serre: 14, tete: 0.86 }, debout: { voit: 4, serre: 24, tete: 0.42 }, haut: 2.02, avance: 0.1, tourne: 0.07, tiers: 0.2, suit: 0.42 },
  // (25/12) le cireur : les deux de profil, en pied, lui d'un côté, celui qui cire de l'autre (il se tourne du côté cote, voir sim/fete.js)
  cireur: { large: { voit: 2.55, serre: 14, tete: 0.74 }, debout: { voit: 4.9, serre: 24, tete: 0.36, tiers: -0.55 }, haut: 2.02, avance: 0.1, tourne: 0.05, tiers: -0.2, suit: 0.42 },
  barque: { large: { voit: 2.5, serre: 14, tete: 0.34 }, debout: { voit: 5, serre: 26, tete: 0.3 }, avance: 0.07, tourne: 0.09, tiers: 0.44, suit: 0.6, droite: true },
};
/**
 * (24/12) Quand il a fini, la fête change de plan, une fois (Sabri, 15/12 : « change de plan parfois : à la fin, la célébration du mec en gros
 * plan ; un plan de très loin, un plan aérien »). de : combien de temps après la fin de sa course (s) ; pour chaque plan : a, l'angle, compté
 * du premier (deg) ; d et h, à combien de lui et à quelle hauteur (m) ; et le cadre, comme au-dessus.
 *   gros : lui et ceux qui le tiennent, au visage ; ciel : d'en haut, toute la mêlée ; loin : au téléobjectif, toute la mêlée, du côté de son
 *   visage (25/12 : de l'autre côté, il ne montrait que des dos, et une fois sur vingt), au ras de la pelouse, ou, s'il fête face à la tribune de la
 *   télé, depuis cette tribune (tribune : sa hauteur) ; autres : les angles essayés ensuite ; proue : la barque, de face, les rameurs l'un derrière l'autre ; pose, chaussure (25/12) : la photo et le cireur, de plus près et
 *   de plus bas.
 */
export const PLAN2 = {
  de: 1.25,
  gros: { a: 20, d: 2.05, h: 1.58, large: { voit: 1.45, serre: 12, tete: 0.54 }, debout: { voit: 2.2, serre: 24, tete: 0.42 }, avance: 0.08, tourne: 0.08, tiers: 0.236, suit: 0 },
  ciel: { a: 34, d: 4, h: 4.1, large: { voit: 2.35, serre: 14, tete: 0.6 }, debout: { voit: 4, serre: 24, tete: 0.4 }, avance: 0.12, tourne: 0.22, tiers: 0.2, suit: 0 },
  loin: { a: 48, autres: [30, 64], d: 8.6, h: 1.3, tribune: 4.3, large: { voit: 2.9, serre: 11, tete: 0.5 }, debout: { voit: 4.6, serre: 20, tete: 0.36 }, avance: 0.1, tourne: 0.06, tiers: 0.236, suit: 0 },
  rangee: { a: 57, d: 3.7, h: 1.34, large: { voit: 2.1, serre: 14, tete: 0.56 }, debout: { voit: 3.4, serre: 24, tete: 0.4 }, avance: 0.1, tourne: 0.07, tiers: 0.12, suit: 0 },
  pose: { a: 16, d: 3, h: 1.05, large: { voit: 1.85, serre: 14, tete: 1.03 }, debout: { voit: 3.75, serre: 24, tete: 0.46 }, haut: 2.02, avance: 0.06, tourne: 0.08, tiers: 0.16, suit: 0 },
  chaussure: { a: 9, d: 2.7, h: 0.72, large: { voit: 2.06, serre: 14, tete: 0.97 }, debout: { voit: 4.7, serre: 24, tete: 0.4, tiers: 0.64 }, haut: 2, avance: 0.08, tourne: 0.05, tiers: 0.34, suit: 0 },
  proue: { a: 22, d: 3.1, h: 1.02, large: { voit: 2, serre: 14, tete: 0.5 }, debout: { voit: 3, serre: 24, tete: 0.4 }, avance: 0.1, tourne: 0.1, tiers: 0.1, suit: 0 },
};
/** Celles dont le second plan est à elles ; les autres le tirent au sort (F.v). */
const LEURS = { barque: ['proue', 'ciel'], berceau: ['rangee', 'gros'], photo: ['pose', 'ciel'], cireur: ['chaussure', 'ciel'], ventre: ['ciel', 'gros'] };
/**
 * La caméra de la fête F peut-elle se poser en (x, z), à h m ? Dans le terrain, loin des filets, et personne d'autre que les siens entre elle et
 * lui ; ou, de haut, dans la tribune de la télé (tele : son côté, le signe de x), par-dessus la barrière et ceux qui y sont accoudés.
 */
export function peutSePoser(m, F, x, z, h, tele = 1) {
  const tribune = h > 3 && x * tele > BX + 0.6 && Math.abs(z) < BZ + 1;
  if (!tribune && (Math.abs(x) > BX - 0.5 || Math.abs(z) > BZ - 1.1 || (Math.abs(x) < 2.9 && Math.abs(z) > LB - 1.2) || (h < 2 && barreDevant(x, z, F.fx, F.fz) < BARRE - 0.7))) return false;
  const vx = F.fx - x, vz = F.fz - z, L = Math.hypot(vx, vz) || 1;
  for (const o of m.joueurs) {
    if (h > 3) { // (de haut, un adversaire juste sous l'objectif remplissait le bas de l'image)
      const dx = o.p.x - x, dz = o.p.z - z, a = (dx * vx + dz * vz) / L;
      if (o.e !== F.e && !o.absent && a > -0.4 && a < 2.4 && Math.abs(dx * vz - dz * vx) / L < 1.7) return false;
      continue;
    }
    if (o.absent || o.i === F.j || F.copains?.some((C) => C.i === o.i && C.la)) continue;
    // (là où il est, et là où son pas l'emmène pendant le plan : un battu qui rentre passait contre l'objectif)
    for (let t = 0; t < 2.2; t += 0.7) {
      const dx = o.p.x + o.v.x * t - x, dz = o.p.z + o.v.z * t - z, u = (dx * vx + dz * vz) / (L * L), e = Math.abs(dx * vz - dz * vx) / L;
      if (u > -0.05 && u < 1 && e < 0.55 + 1.1 * Math.min(u, 0.6)) return false;
    }
  }
  return true;
}
/** Le second plan de la fête F : { nom, x, z, h, cote }, là où la caméra peut se poser et où personne ne le cache (libre(x, z, h)), ou null s'il n'y a pas la place. */
export function secondPlan(F, libre) {
  const noms = LEURS[F.nom] ?? (F.v < 0.44 ? ['gros', 'ciel', 'loin'] : F.v < 0.7 ? ['ciel', 'gros', 'loin'] : ['loin', 'gros', 'ciel']), c0 = F.u < 0.5 ? 1 : -1;
  for (const nom of noms) {
    // (la barque se voit de sa proue, la file derrière lui, même de haut ; du côté où était la caméra ; le cireur, bien de profil)
    const N = PLAN2[nom], file = F.nom === 'barque', base = file ? F.hf : nom === 'gros' || nom === 'rangee' || nom === 'loin' ? F.face : F.cam, cote = file ? (Math.sin(F.cam - F.hf) >= 0 ? 1 : -1) : c0;
    for (const h of N.tribune ? [N.h, N.tribune] : [N.h]) for (const a of N.autres ? [N.a, ...N.autres] : [N.a]) for (const g of nom === 'proue' ? [cote] : nom === 'chaussure' ? [-cote] : [cote, -cote]) for (const k of [1, 0.85, 0.72]) {
      const b = base + (g * a * Math.PI) / 180, x = F.fx + Math.sin(b) * N.d * k, z = F.fz + Math.cos(b) * N.d * k;
      if (libre(x, z, h)) return { nom, x, z, h, cote: g };
    }
  }
  return null;
}
/**
 * (23/12) Le cadre d'un plan de coupe (sim/coupe.js : une occasion manquée, un bel arrêt) : la même caméra basse, plus près. À la
 * taille, tourné vers l'air qu'il a devant lui, au nombre d'or de l'image (tiers, part de la demi-largeur : 0,236 = 0,618 de l'écran).
 */
export const COUPE_TELE = { large: { voit: 1.95, serre: 12, tete: 0.62 }, debout: { voit: 2.75, serre: 20, tete: 0.4 }, avance: 0.07, tourne: 0.09, tiers: 0.236 };
/**
 * (31/12) Le cadre de la main tendue (sim/main-tendue.js) : les deux de profil, au milieu, l'herbe sous eux. Il est assis, puis debout : le haut de l'image
 * reste à la hauteur d'un homme (haut, m), elle ne monte pas avec lui. Assis, il tient toute sa longueur : elle est tournée vers lui (vers, m), un peu plus
 * basse (baisse, m) et plus ouverte, surtout au téléphone tenu droit (ouvre) ; elle se resserre sur eux deux pendant qu'il se lève.
 */
export const MAIN_TELE = { large: { voit: 2.25, serre: 14, tete: 0.62, ouvre: 0.12 }, debout: { voit: 3.4, serre: 24, tete: 0.4, ouvre: 0.36 }, avance: 0.08, tourne: 0.1, tiers: 0, haut: 1.95, baisse: 0.3, vers: 0.33 };
/** (23/12) Le cadre du check, au coup de sifflet final (sim/final.js) : deux joueurs de trois quarts, au milieu, sous le tableau et le nom ; au téléphone tenu droit, de plus loin pour les avoir tous les deux. */
export const CHECK_TELE = { large: { voit: 2.05, serre: 14, tete: 0.44 }, debout: { voit: 3.3, serre: 24, tete: 0.4 }, avance: 0.09, tourne: 0.13, tiers: 0 };
/**
 * (23/12) La mi-temps (sim/pause.js) : deux partenaires marchent vers elle, elle recule devant eux du même pas. En largeur, eux au nombre d'or,
 * et le troisième de l'autre côté, derrière ; debout, eux au milieu.
 */
export const PAUSE_TELE = { large: { voit: 2.3, serre: 13, tete: 0.52 }, debout: { voit: 3.5, serre: 24, tete: 0.4 }, avance: 0.1, tourne: 0.07, tiers: 0.236 };
/**
 * (23/12) L'arbitre qui siffle un coup franc (rendu/arbitre.js) : de quand à quand après la faute (s ; le coup franc se joue au plus tôt à 1,2 s :
 * sim/constantes.js), et le cadre : à la taille, le bras tendu dans l'image ; au téléphone tenu droit, de plus loin.
 */
export const ARBITRE_TELE = { de: 0.1, a: 1.4, large: { voit: 2.0, serre: 12, tete: 0.62 }, debout: { voit: 4, serre: 22, tete: 0.42, tiers: 0.3 }, avance: 0.06, tourne: 0.05, tiers: 0.236 };
/** Après un plan de coupe, ou quand la balle est reposée loin : la télé rouvre serrée (part de sa distance), puis s'élargit. */
const ROUVRE = 0.74;
/** (25/12) Quand c'est à quelqu'un de la jouer (une touche, une sortie de but), presque ouverte dès la première image : il cherche à qui la donner. */
const ROUVRE_ARRET = 0.93;

/** Les repères P tiennent-ils ensemble à l'écran quand la caméra est à k fois sa distance ? Ce qui manque (0 : ils tiennent). */
function manque(v, r, P, i0, n, t, aspect, k) {
  const vx = r.x + (v.x - r.x) * k, vy = r.y + (v.y - r.y) * k;
  let lo = -9, hi = 9, zlo = -99, zhi = 99;
  for (let i = i0; i < n; i++) {
    const b = P[i], F = b.F, a = Math.atan2(vy - b.y, vx - b.x);
    lo = Math.max(lo, a + Math.atan(F.bas * t)); hi = Math.min(hi, a + Math.atan(F.haut * t));
  }
  const p = lo <= hi ? clamp(Math.atan2(vy - r.y, vx - r.x), lo, hi) : (lo + hi) / 2;
  for (let i = i0; i < n; i++) {
    const b = P[i], F = b.F, a = Math.atan2(vy - b.y, vx - b.x), prof = (vx - b.x) * Math.cos(p) + (vy - b.y) * Math.sin(p);
    const m = (F.xb + (F.x - F.xb) * smooth(Math.tan(p - a) / t, -0.05, 0.3)) * prof * t * aspect;
    zlo = Math.max(zlo, b.z - m); zhi = Math.min(zhi, b.z + m);
  }
  return Math.max(0, lo - hi) + Math.max(0, zlo - zhi) * 0.1;
}
/**
 * Corrige la place voulue de la caméra (v, elle regarde vers −x) et son regard (r) pour que les n repères de P { x, y, z, F }
 * restent chacun dans sa fenêtre : elle recule s'il le faut, son regard se relève ou se baisse, puis elle glisse le long du
 * terrain. Du moins au plus important : le ballon, en dernier, l'emporte. t : tan(fov / 2). Les i0 premiers ne la font reculer que de RECUL_CIBLE ; recul : ce qu'elle peut reculer pour les autres.
 */
function tenirReperes(v, r, P, i0, n, t, aspect, ciel, recul) {
  // ce qu'il faut de recul pour les repères i… : de k1 (déjà pris) à kMax
  const recule = (i, k1, kMax) => {
    if (n - i < 2 || manque(v, r, P, i, n, t, aspect, k1) <= 0) return k1;
    let a = k1, b = kMax;
    for (let q = 0; q < 9; q++) { const c = (a + b) / 2; if (manque(v, r, P, i, n, t, aspect, c) > 0) a = c; else b = c; }
    return b;
  };
  let k = recule(i0, 1, recul); if (i0 && k < RECUL_CIBLE) k = recule(0, k, RECUL_CIBLE);
  if (k > 1) { v.x = r.x + (v.x - r.x) * k; v.y = r.y + (v.y - r.y) * k; }
  const p0 = Math.atan2(v.y - r.y, v.x - r.x);
  let p = Math.max(p0, Math.atan2(v.y, v.x + LX) + Math.atan(ciel * t));
  for (let i = 0; i < n; i++) { const q = P[i], a = Math.atan2(v.y - q.y, v.x - q.x); p = clamp(p, a + Math.atan(q.F.bas * t), a + Math.atan(q.F.haut * t)); }
  // (elle se baisse de 16° au plus, et ne se relève que de 9° : assez pour une chandelle, dont l'ombre reste à l'image)
  p = clamp(p, p0 - 0.16, p0 + 0.28);
  r.x = v.x - (v.y - r.y) / Math.tan(p);
  let z = v.z;
  for (let i = 0; i < n; i++) {
    const q = P[i], F = q.F, demi = ((v.x - q.x) * Math.cos(p) + (v.y - q.y) * Math.sin(p)) * t * aspect;
    const yb = Math.tan(p - Math.atan2(v.y - q.y, v.x - q.x)) / t; // sa hauteur à l'écran (−1 en bas, 1 en haut)
    const m = (F.xb + (F.x - F.xb) * smooth(yb, -0.05, 0.3)) * demi;
    z = clamp(z, q.z - m, q.z + m);
  }
  v.z = z; r.z = z;
}
/** Un repère qui apparaît ou disparaît sans à-coup : il part du ballon et y revient (part, 0 à 1), sa place suit la sienne par un ressort. */
function repere(c, nom, but, y, B, F, dt) {
  const R = (c.reperes[nom] ??= { x: 0, z: 0, part: 0, p: { x: 0, y: 0, z: 0, F: null } });
  if (but) {
    if (R.part < 0.02) { R.x = but.x; R.z = but.z; R.xv = 0; R.zv = 0; }
    ressortCritique(R, 'x', but.x, 11, dt); ressortCritique(R, 'z', but.z, 11, dt);
  }
  ressortCritique(R, 'part', but ? but.part ?? 1 : 0, but ? 13 : 6, dt);
  if (R.part < 0.02) return null;
  const p = R.p, k = clamp(R.part, 0, 1);
  p.x = B.x + (R.x - B.x) * k; p.y = B.y + (y - B.y) * k; p.z = B.z + (R.z - B.z) * k; p.F = F;
  return p;
}

// ── (22/12) un visage se filme depuis la pelouse ──
// Un buteur tourné vers le but était filmé de derrière les filets, la barre en travers de l'image. L'angle voulu est décalé
// du moins possible pour que la caméra reste sur le terrain (aussi pour le gros plan du ralenti), et pour que personne ne
// se tienne devant elle.
const ECARTS_FACE = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6, 2, -2, 2.5, -2.5, Math.PI];
const surPelouse = (I, a, d, marge = 0) => Math.abs(I.x + Math.sin(a) * d) < 9.2 + marge && Math.abs(I.z + Math.cos(a) * d) < 13.4 + marge;
/** Ce que les autres [{ x, z }] cachent à une caméra à la distance d de I, à l'angle a ; demi : la tangente de son demi-champ. */
function gene(I, a, d, autres, demi) {
  const s = Math.sin(a), c = Math.cos(a);
  let g = 0;
  for (const o of autres) {
    const dx = o.x - I.x, dz = o.z - I.z, u = dx * s + dz * c; // u : de combien il est plus près de la caméra que I
    if (u > 0.4 && u < d + 0.4 && Math.abs(dx * c - dz * s) < demi * Math.max(0, d - u) + 0.5) g += 1 + u / d;
  }
  return g;
}
/** De combien tourner autour de I { x, z } (rad) pour qu'une caméra à la distance d, à l'angle a, soit sur la pelouse, la vue dégagée. */
export function ecartPelouse(I, a, d, autres = null, demi = 0.5) {
  let mieux = 0, cout = Infinity;
  for (const e of ECARTS_FACE) {
    if (!surPelouse(I, a + e, d)) continue;
    const k = Math.abs(e) * 0.5 + (autres ? gene(I, a + e, d, autres, demi) : 0);
    if (k < cout - 1e-9) { cout = k; mieux = e; }
  }
  return mieux;
}

/**
 * (24/12, Bola : « un jeu triple A […] À FC Mobile et à FIFA 27 ») Le coup franc devant un mur. De la tribune, on ne voyait ni le but qu'on vise,
 * ni ce que le mur en cache : la caméra passe derrière le tireur, par une coupe, et tient dans la même image la balle, lui, le mur, le gardien
 * et le but. Sa place et son regard sont dans sim/mur.js (MUR.vue, vueTireur) : dans l'axe de la balle au but, ce que le mur cache à la caméra, il le cache à
 * la balle. large et debout : l'angle (deg), au plus, et où est la balle dans l'image (part de demi-écran, sous le milieu) ; remplit : la part de la largeur que
 * prend ce qu'elle doit tenir.
 * avance : pendant qu'il vise, elle vient de si peu (part de la distance, en s secondes) ; suit : la balle partie, le regard va vers le but et
 * la suit d'un peu (w : pulsation du ressort), elle avance de tant (m), monte de tant (m), comme au bout d'une grue, et serre l'angle (part). Sans
 * monter, le mur et le tireur, qui court voir, étaient devant le but quand la balle y entrait.
 */
export const COUP_FRANC_TELE = {
  large: { fov: 31, max: 46, balle: -0.42 }, debout: { fov: 50, max: 78, balle: -0.34 }, remplit: 0.8,
  avance: 0.07, s: 3.5, w: 3.4, suit: 0.3, pas: 1.5, monte: 1.7, serre: 0.86,
};
/**
 * Où la poser pour un coup franc : F { x, z (la balle), zb (la ligne de but), cote (1 : le tireur est à droite de la balle, vu d'elle ; -1 : à gauche) },
 * E { large, aspect }. Remplit K : x, y, z (sa place), a, p (où elle regarde : cap et tangage, rad), fov (deg), et a1, p1 (le but).
 */
export function placerCoupFranc(F, E, K) {
  const N = E.large ? COUP_FRANC_TELE.large : COUP_FRANC_TELE.debout, bx = F.x, bz = F.z;
  vueTireur(bx, bz, F.zb, F.cote, K);
  K.y = MUR.vue.h;
  // l'angle qui tient tout, au moins celui de l'écran
  K.fov = clamp((2 * Math.atan(Math.tan(Math.min(1.2, K.demi / COUP_FRANC_TELE.remplit)) / E.aspect) * 180) / Math.PI, N.fov, N.max);
  K.p = -Math.atan((K.y - 0.11) / Math.hypot(bx - K.x, bz - K.z)) - Math.atan(N.balle * Math.tan((K.fov * Math.PI) / 360));
  // et la balle partie : le but, un peu au-dessus de la ligne
  K.monte = E.reduit ? 0 : COUP_FRANC_TELE.monte;
  K.a1 = Math.atan2(-K.x, F.zb - K.z); K.p1 = -Math.atan((K.y + K.monte - 1.05) / (Math.hypot(K.x, F.zb - K.z) - COUP_FRANC_TELE.pas));
  return K;
}

/**
 * (25/12) Le corner, de derrière le tireur : lui et la balle devant, puis la surface entière, le but de l'autre côté de l'image. Sa place et son axe sont
 * dans sim/arrets.js (COIN_VU, vueCorner) : le stick montre l'homme qu'on voit de ce côté. large et debout : l'angle (deg), au plus, et où est la
 * balle dans l'image (part de demi-écran, sous le milieu) : les têtes du second poteau restent alors sous le tableau du score. cote : ce qu'elle voit
 * de part et d'autre de son axe (la tangente), du tireur au dernier partenaire. serre : pendant qu'il choisit, l'angle se resserre de tant (part), en s
 * secondes. tireur, but : jusqu'où ils vont, de chaque côté de l'axe (rad) ; doigts : ce que les commandes prennent sur les bords (part de la hauteur de
 * l'écran : le stick, les boutons, les plus hauts d'entre eux, un liseré) ; sur une tablette, le tireur était dessous. devant : ce qui est à moins de tant
 * (m) d'elle n'est pas dessiné (match.js, viderDevant), et gens : les passants à moins de tant ne sont pas là ; le tireur est à 6,3 m, l'herbe à 6,7 m.
 */
export const CORNER_TELE = {
  large: { fov: 34.6, max: 46, balle: -0.72 }, debout: { fov: 58, max: 78, balle: -0.3 }, cote: 0.35, serre: 0.04, s: 3,
  tireur: 0.305, but: 0.3, doigts: { stick: 0.29, boutons: 0.47, haut: 0.2, bord: 0.06 }, devant: 5, gens: 10.5,
};
/** Où la poser pour un corner : F { x, z (la balle), zb (la ligne de but) }, E { large, aspect, tactile }. Remplit K : x, y, z, a, p (cap et tangage, rad), fov (deg) et pres (m : ce qu'elle dessine commence là). */
export function placerVueCorner(F, E, K) {
  // (cote : 1, le but est à gauche de l'image et le tireur à droite ; -1, l'inverse)
  const T = CORNER_TELE, N = E.large ? T.large : T.debout, cote = Math.sign(F.x * F.zb) || 1, D = E.tactile && E.large ? T.doigts : null;
  vueCorner(F.x, F.z, F.zb, K);
  K.y = K.h;
  K.fov = clamp((2 * Math.atan(T.cote / E.aspect) * 180) / Math.PI, N.fov, N.max);
  // (elle tourne un peu, et s'ouvre s'il le faut : ni lui sous les boutons, ni le but hors de l'image)
  const bord = (q) => (D ? 1 - (2 * q) / E.aspect : 0.95), bT = bord(cote > 0 ? D?.boutons : D?.stick), bB = bord(cote > 0 ? D?.bord : D?.haut);
  const vu = (b) => Math.atan(b * E.aspect * Math.tan((K.fov * Math.PI) / 360));
  while (K.fov < N.max && vu(bT) + vu(bB) < T.tireur + T.but) K.fov += 0.5;
  K.a = K.axe - cote * (Math.max(0, T.tireur - vu(bT)) - Math.max(0, T.but - vu(bB)));
  const v = (K.fov * Math.PI) / 360;
  K.p = -Math.atan((K.y - 0.11) / Math.hypot(F.x - K.x, F.z - K.z)) - Math.atan(N.balle * Math.tan(v));
  // (jamais plus loin que l'herbe du bas de l'image : un téléphone debout voit à 3,9 m)
  K.pres = Math.min(T.devant, (0.95 * K.y * Math.cos(v)) / Math.sin(v - K.p));
  return K;
}

export function creerCameraTele() {
  return {
    pos: { x: 0, y: 8.5, z: 12 }, regard: { x: 0, y: 0, z: 0 }, dernierBut: null,
    f: { x: 0, xv: 0, z: 0, zv: 0 }, // le foyer (sol) et sa vitesse
    vb: { x: 0, z: 0 },               // la vitesse de la balle, lissée
    recul: 0, zoom: { s: 1, sv: 0 }, face: false, faceIntro: false, faceT: 0, faceCap: 0, faceBas: 0, ecartFace: 0, coupe: false,
    _v: { x: 0, y: 0, z: 0 }, _r: { x: 0, y: 0, z: 0 }, _b: { x: 0, y: 0, z: 0 }, _o: { x: 0, z: 0 }, _F: { x: 0, xb: 0, haut: 0, bas: 0 }, reperes: {}, _P: [null, null, null, null, null, null],
  };
}

/** Le foyer posé tout de suite (un scénario, un nouveau match : pas de travelling depuis l'ancienne place). */
export function poserFoyer(c, x, z) { c.f.x = x; c.f.z = z; c.f.xv = 0; c.f.zv = 0; c.vb.x = 0; c.vb.z = 0; c._b = { x, y: 0.11, z }; c.reperes = {}; }

/**
 * Une image. E : { phase, phaseT, butPause, balle {x,y,z,vx,vz}, zBut (le but visé par une frappe, ou null),
 * large (paysage), petit (un téléphone tenu en largeur), px (la largeur de l'écran, en points), tactile (les commandes au doigt sont à l'écran), fov (degrés, vertical), aspect, celebre {x,z,cap} (le joueur filmé en pied, ou null : plan de la télé),
 * autres (la place des autres joueurs [{ x, z }], ou null : la caméra d'un visage évite de les avoir devant elle), intro (plan de l'intro et de l'attente), duel (un porteur pressé près d'un but), pres (la part de sa distance où se resserrer, ou null : le buteur qui se relève), moi { x, z, part } (le joueur à garder
 * avec le ballon : quiSuivre, ou null ; part, 0 à 1 : ce qu'il compte), cible { x, z, part } (celui à qui irait la passe du porteur, ou null), chute { x, z } (là où une balle en l'air retombe, ou null), fond { x, z } (balle arrêtée : là où ses partenaires attendent, ou null) }.
 * fete : la caméra de la fête du but, ou null { x, z, h (sa place), y (la hauteur visée quand il s'arrête), fx, fz (là où il finit), t (depuis
 * qu'il finit sa course, en s, négatif avant), cote (±1) } ; celebre porte alors aussi sa vitesse (vx, vz). (23/12) Pour un plan de
 * coupe, la même, avec cadre : COUPE_TELE (CHECK_TELE au check de la fin, PAUSE_TELE à la mi-temps : là, x, z, fx, fz avancent avec eux). raccord : la balle vient d'être reposée ailleurs, une coupe au lieu d'un panoramique ; aJouer : c'est à quelqu'un de la jouer (balle arrêtée, ou dans les gants), la télé rouvre large.
 * coupFranc : (24/12) un coup franc devant un mur, ou null (cameraCoupFranc) ; corner : (25/12) un corner, de même (cameraCorner).
 * Écrit c.pos et c.regard (repère du jeu), et c.fov : l'angle voulu (deg), ou null (celui de l'écran).
 */
export function majCameraTele(c, E, dt, P = CAMERA_TELE) {
  let voulu = c._v, regard = c._r;
  const face = !!E.celebre;
  // (22/12) le plan d'un buteur, ou de la fin, arrive et repart par une coupe, comme à la télé : en y volant, la caméra passait à
  // travers les joueurs. L'intro, elle, garde son envol vers la caméra de la télé.
  const fete = face && !!E.fete, tir = face ? null : E.coupFranc ? 'coupFranc' : E.corner ? 'corner' : null;
  const coupe = (face !== c.face && !(face ? E.intro : c.faceIntro)) || fete !== !!c.fete || tir !== (c.tir ?? null) || !!E.raccord;
  c.coupe = coupe; c.face = face; c.fete = fete; c.tir = tir; if (face) c.faceIntro = !!E.intro;
  if (fete) { cameraFete(c, E, dt, coupe); return c; }
  if (tir) { (tir === 'corner' ? cameraCorner : cameraCoupFranc)(c, E, dt, coupe); return c; }
  c.fov = null;
  if (face) {
    const I = E.celebre;
    if (coupe) { c.faceT = 0; c.faceCap = I.cap; }
    c.faceT += dt;
    // son cap, suivi de loin : il se retourne, la caméra ne tourne pas avec lui
    if (E.intro) c.faceCap = I.cap; else c.faceCap += Math.atan2(Math.sin(I.cap - c.faceCap), Math.cos(I.cap - c.faceCap)) * (1 - Math.exp(-dt * 1.2));
    const d = E.intro ? 3.4 : Math.max(3.6, 4.6 - 0.4 * c.faceT); // la célébration : en pied, puis la caméra s'approche doucement
    let ang = c.faceCap + (E.intro ? 0.35 : -0.5 + 0.1 * c.faceT);
    if (coupe || !surPelouse(I, ang + c.ecartFace, d, 0.5)) c.ecartFace = ecartPelouse(I, ang, d, E.autres, Math.tan((E.fov * Math.PI) / 360) * E.aspect);
    ang += c.ecartFace;
    voulu.x = I.x + Math.sin(ang) * d; voulu.y = E.intro ? 1.7 : 1.2; voulu.z = I.z + Math.cos(ang) * d;
    regard.x = I.x; regard.y = E.intro ? 1.45 : 1.25; regard.z = I.z;
    // (22/12) un buteur encore au sol (ciseau, retourné, tête plongeante) : le regard descend avec lui, et remonte quand il se relève
    const bas = E.bassin != null ? clamp(0.92 - E.bassin, 0, 0.8) : 0;
    c.faceBas = coupe ? bas : c.faceBas + (bas - c.faceBas) * (1 - Math.exp(-dt * 3));
    voulu.y -= 0.3 * c.faceBas; regard.y -= 0.75 * c.faceBas;
    // en largeur, « BUT » est au milieu de l'écran et la carte du buteur à gauche : lui se tient au tiers droit
    if (E.large && !E.intro) { const l = 0.34 * d * Math.tan((E.fov * Math.PI) / 360) * E.aspect; for (const q of [voulu, regard]) { q.x -= Math.cos(ang) * l; q.z += Math.sin(ang) * l; } }
  } else {
    const b = E.balle, large = E.large, zBut = E.zBut;
    if (coupe) { poserFoyer(c, b.x, b.z); if (E.raccord) { c.zoom.s = E.aJouer ? ROUVRE_ARRET : ROUVRE; c.zoom.sv = 0; } }
    // la cible du foyer : la balle et le but visé (une frappe), sinon là où va la balle
    let cx, cz;
    const kv = 1 - Math.exp(-dt / P.lisse);
    c.vb.x += (b.vx - c.vb.x) * kv; c.vb.z += (b.vz - c.vb.z) * kv;
    const w = zBut != null ? P.wTir : P.w;
    if (zBut != null) { cx = b.x + c.vb.x * 0.2; cz = b.z * 0.4 + zBut * 0.6; }
    else {
      // un ressort critique suivant une cible qui file à v reste 2v/ω derrière : on vise d'autant plus loin, pour que
      // le foyer soit, net, `avance` secondes devant la balle
      const t = P.avance + 2 / w;
      cx = b.x + clamp(c.vb.x * t, -P.avanceX, P.avanceX);
      cz = b.z + clamp(c.vb.z * t, -P.avanceZ, P.avanceZ);
    }
    ressortCritique(c.f, 'x', cx, w, dt); ressortCritique(c.f, 'z', cz, w, dt);
    // le recul d'une frappe (0..1, filtré) : il élargit les bornes du foyer et éloigne la caméra, sans à-coup quand la
    // frappe finit (arrêt, contre) : tout suit c.recul, jamais l'interrupteur « frappe en cours »
    c.recul += ((zBut != null ? 1 : 0) - c.recul) * (1 - Math.exp(-dt * 2.5));
    if (zBut != null) c.dernierBut = zBut;
    // la distance qui montre la largeur voulue (largeurVue) ; plus elle est près, plus la caméra suit la balle, vers la touche
    // proche comme vers les corners, qui restent à l'image
    const petit = large && E.petit, L = large ? largeurVue(E.aspect, E.px) : 0, D0 = large ? L / (2 * TAN17 * E.aspect) : 0;
    // (elle vise un peu en deçà du milieu : les partenaires du côté proche passaient sous le bas de l'image, un sur cinq au téléphone)
    const X0 = petit ? 0.9 : 0;
    const suit = large ? clamp(0.3 + (25.3 - D0) * 0.045, 0.3, 0.6) : 0.3;
    const lim = large ? (petit ? 21 : 19) - L / 2 + 2 * c.recul : 11 + 2.5 * c.recul;
    const fx = clamp(c.f.x, -6, 6), fz = clamp(c.f.z, -lim, lim);
    voulu.x = large ? D0 * 0.87 + X0 + 0.3 * Math.max(0, fx) * smooth(suit, 0.3, 0.5) : 15.5; voulu.y = large ? D0 * 0.493 : 11; voulu.z = fz;
    // (23/12, mesuré sur la vidéo de FC Mobile de Sabri : le ballon y reste entre 41 et 56 % de la hauteur de l'image) quand le jeu
    // passe de l'autre côté du terrain, le regard l'y suit presque en entier : le ballon collait au tiers du haut (33 %), sous
    // le score, au-dessus d'une demi-image de pelouse vide
    let rx = fx * (large && fx < 0 ? suit + 0.4 : suit) + (large ? X0 : 0.6);
    if (!large) {
      // au téléphone, le panneau proche (x = +10) reste au-dessus de 72 % de la hauteur de l'écran (au-dessus du
      // pouce) quand la balle s'en approche : le foyer glisse vers lui, au même ressort (aucune secousse)
      const H = voulu.y, f = (E.fov * Math.PI) / 360;
      const ap = Math.atan2(H, voulu.x - 10), a0 = ap - Math.atan(0.44 * Math.tan(f));
      const rxMin = voulu.x - H / Math.tan(a0);
      const k = smooth(c.f.x, 2, 7.5);
      rx = Math.max(rx, rx + (rxMin - rx) * k);
    }
    regard.x = rx; regard.y = 0; regard.z = fz;
    // le recul : ce qu'il faut pour tenir la balle et le but dans la largeur du cadre
    let k = 1;
    if (c.recul > 1e-3 && c.dernierBut != null) {
      const D = Math.hypot(voulu.x - regard.x, voulu.y - regard.y);
      const demi = D * Math.tan(Math.atan(Math.tan((E.fov * Math.PI) / 360) * E.aspect));
      const besoin = Math.abs(b.z - c.dernierBut) / 2 + 1.6;
      k = 1 + (clamp(besoin / Math.max(1, demi), 1, 1.7) - 1) * c.recul;
    }
    // le duel près d'un but : un peu plus serré (le recul d'une frappe l'emporte)
    ressortCritique(c.zoom, 's', E.pres ?? (E.duel && zBut == null ? P.serre : 1), E.pres ? 3.4 : 2.2, dt);
    k *= c.zoom.s;
    voulu.x = regard.x + (voulu.x - regard.x) * k; voulu.y = regard.y + (voulu.y - regard.y) * k;
    // le ballon dans sa fenêtre : là où il sera quand le cadre arrivera (0,2 s), et jamais au-delà de la ligne de plus de 1 m ;
    // lui aussi par un ressort (un ballon reposé au corner d'un coup ne donne pas d'à-coup au cadre)
    const F = !large ? FENETRES.portrait : E.tactile || petit ? FENETRES.paysageDoigt : FENETRES.paysage, B = c._b;
    if (B.xv == null) { B.x = b.x; B.y = b.y; B.z = b.z; }
    // (22/12 : une chandelle monte à 14 m/s ; la caméra lève les yeux dès qu'elle part, vers là où elle sera dans un tiers de seconde)
    const vy = dt > 0 && B.y0 != null ? clamp((b.y - B.y0) / dt, 0, 16) : 0; B.y0 = b.y;
    ressortCritique(B, 'x', clamp(b.x + c.vb.x * 0.36, -11, 11), 12, dt); ressortCritique(B, 'y', b.y + 0.34 * vy, 12, dt); ressortCritique(B, 'z', clamp(b.z + c.vb.z * 0.36, -16, 16), 12, dt);
    B.F = F.ballon;
    // (22/12) le joueur qu'on tient et le point de chute d'une balle en l'air aussi : la passe en l'air partait au bord du
    // terrain, son receveur et l'endroit où elle retombait étaient hors de l'écran, ou sous les pouces
    // (25/12 : l'image vient de couper, ils y sont déjà ; la caméra glissait vers eux pendant une demi-seconde)
    let n = 0, i0 = 0; const dr = coupe ? 1 : dt;
    // (25/12) celui à qui irait la passe (le chevron creux), le moins important : on voit à qui on va la donner avant de la donner
    const cible = repere(c, 'cible', E.cible ?? null, 0.9, B, F.cible, dr);
    if (cible) { c._P[n++] = cible; i0 = 1; }
    const moi = repere(c, 'moi', E.moi, 0.9, B, F.moi, dr), chute = repere(c, 'chute', E.chute, 0.05, B, F.chute, dr);
    // (23/12) une balle arrêtée : la caméra tient aussi l'endroit où ses partenaires attendent (E.fond : le second poteau au corner, le
    // milieu du terrain à la touche). Du côté de la caméra, le ballon en bas de l'image, ils sortaient par le haut
    const fond = repere(c, 'fond', E.fond ?? null, 1.75, B, F.fond ?? F.chute, dr), pose = fond ? clamp(c.reperes.fond.part, 0, 1) : 0;
    if (fond) c._P[n++] = fond;
    if (pose && F.arret) { const W = c._F; W.x = F.ballon.x; W.haut = F.ballon.haut; W.xb = F.ballon.xb + (F.arret.xb - F.ballon.xb) * pose; W.bas = F.ballon.bas + (F.arret.bas - F.ballon.bas) * pose; B.F = W; }
    if (moi) c._P[n++] = moi;
    if (chute) c._P[n++] = chute;
    // (22/12) une chandelle : elle recule pour garder ensemble le ballon et son ombre. À deux, ou en ligne, elle n'a ni joueur ni
    // point de chute à suivre, et un ballon monté à six mètres sortait par le haut de l'image
    c._o.x = B.x; c._o.z = B.z;
    const ombre = repere(c, 'ombre', B.y > 2.2 ? c._o : null, 0.05, B, F.chute, dr);
    if (ombre) c._P[n++] = ombre;
    c._P[n++] = B;
    tenirReperes(voulu, regard, c._P, i0, n, Math.tan((E.fov * Math.PI) / 360), E.aspect, F.ciel, RECUL + (RECUL_ARRET - RECUL) * pose);
  }
  if (coupe) { for (const k of AXES) { c.pos[k] = voulu[k]; c.regard[k] = regard[k]; c.pos[VITESSE[k]] = c.regard[VITESSE[k]] = 0; } return c; }
  // la place et le regard de la caméra : des ressorts critiques aussi (une frappe : le cadre rejoint le but plus vite) ;
  // la vitesse du cadre ne casse jamais, même quand la cible change d'un coup (frappe, but, célébration)
  const w = face ? P.wFace : c.recul > 0.05 ? P.wCadreTir : P.wCadre;
  // (22/12) une balle partie plus vite que le cadre : près du bord de l'écran, la caméra glisse plus vite (toujours le même
  // ressort, sans à-coup) au lieu de la laisser sortir
  let wz = w, wx = w;
  if (!face) {
    const t = Math.tan((E.fov * Math.PI) / 360), p = Math.atan2(c.pos.y - c.regard.y, c.pos.x - c.regard.x), b = E.balle;
    const demi = ((c.pos.x - b.x) * Math.cos(p) + (c.pos.y - b.y) * Math.sin(p)) * t * E.aspect;
    const vise = Math.sign(b.z - c.pos.z) * ((c.posVise ?? 0) - c.pos.z) >= 0 ? 1 : 0;
    // (un téléphone tenu debout voit moins large : la caméra part plus tôt, et glisse plus vite)
    let hv = 0, hate = vise * smooth(Math.abs(b.z - c.pos.z) / Math.max(1, demi), E.large ? 0.62 : 0.5, E.large ? 0.95 : 0.85);
    // (25/12) pareil pour celui qui va recevoir la passe, s'il est encore hors de l'image
    if (E.moi) {
      const I = E.moi, dm = ((c.pos.x - I.x) * Math.cos(p) + (c.pos.y - 0.9) * Math.sin(p)) * t * E.aspect;
      if (Math.sign(I.z - c.pos.z) * (voulu.z - c.pos.z) > 0) hate = Math.max(hate, (I.part ?? 1) * smooth(Math.abs(I.z - c.pos.z) / Math.max(1, dm), 0.8, 1.05));
      // (d'un bord à l'autre : il est au-dessus ou au-dessous de l'image, elle relève ou baisse les yeux plus vite)
      const yI = Math.tan(p - Math.atan2(c.pos.y - 0.9, c.pos.x - I.x)) / t;
      hv = (I.part ?? 1) * Math.max(smooth(yI, 0.8, 1), smooth(-yI, 0.7, 0.95));
    }
    c.presseV = (c.presseV ?? 0) + (hv - (c.presseV ?? 0)) * (1 - Math.exp(-dt / (hv > (c.presseV ?? 0) ? 0.08 : 0.2)));
    wx = w + 6 * c.presseV;
    c.presse = (c.presse ?? 0) + (hate - (c.presse ?? 0)) * (1 - Math.exp(-dt / (hate > (c.presse ?? 0) ? 0.08 : 0.14)));
    wz = w + (E.large ? 6 : 9) * c.presse; c.posVise = voulu.z;
  }
  for (const k of AXES) { const q = k === 'z' ? wz : wx; ressortCritique(c.pos, k, voulu[k], q, dt, P.aMax, P.sMax); ressortCritique(c.regard, k, regard[k], q * 1.15, dt, P.aMax, P.sMax); }
  return c;
}

/** Une image de la caméra du coup franc (E.coupFranc) : { x, z, zb, cote (placerCoupFranc), t (depuis qu'elle est là, s), partie (la balle est partie) }. */
function cameraCoupFranc(c, E, dt, coupe) {
  const T = COUP_FRANC_TELE, F = E.coupFranc, K = (c.tireur ??= {}), b = E.balle;
  if (coupe || K.aspect !== E.aspect) { placerCoupFranc(F, E, K); K.aspect = E.aspect; }
  if (coupe) { K.u = K.uv = 0; K.ga = K.a1; K.gp = K.p1; K.gav = K.gpv = 0; }
  // elle vient doucement pendant qu'il vise ; la balle partie, elle avance encore, et le regard passe de lui au but, avec la balle
  ressortCritique(K, 'u', F.partie ? 1 : 0, T.w, dt);
  const vient = E.reduit ? 0 : T.avance * smooth(F.t, 0, T.s), dx = F.x - K.x, dz = F.z - K.z, l = Math.hypot(dx, dz) || 1, k = vient + (T.pas * K.u) / l;
  c.pos.x = K.x + dx * k; c.pos.z = K.z + dz * k; c.pos.y = K.y + K.monte * K.u;
  const bx = b.x - c.pos.x, bz = b.z - c.pos.z, L = Math.hypot(bx, bz) || 1, ecart = (a) => Math.atan2(Math.sin(a - K.a1), Math.cos(a - K.a1));
  ressortCritique(K, 'ga', K.a1 + T.suit * clamp(ecart(Math.atan2(bx, bz)), -0.3, 0.3), 6, dt);
  ressortCritique(K, 'gp', K.p1 + T.suit * clamp(Math.atan((b.y - c.pos.y) / L) - K.p1, -0.12, 0.3), 6, dt);
  const a = K.a + Math.atan2(Math.sin(K.ga - K.a), Math.cos(K.ga - K.a)) * K.u, p = K.p + (K.gp - K.p) * K.u;
  c.regard.x = c.pos.x + Math.sin(a) * Math.cos(p) * 10; c.regard.z = c.pos.z + Math.cos(a) * Math.cos(p) * 10; c.regard.y = c.pos.y + Math.sin(p) * 10;
  c.fov = K.fov * (1 - (1 - T.serre) * K.u);
  for (const q of AXES) c.pos[VITESSE[q]] = c.regard[VITESSE[q]] = 0;
}

/** Une image de la caméra du corner (E.corner) : { x, z, zb (placerVueCorner), t (depuis que l'image a coupé, s) }. Posée : rien ne bouge que l'angle, à peine. */
function cameraCorner(c, E, dt, coupe) {
  const T = CORNER_TELE, F = E.corner, K = (c.coin ??= {});
  if (coupe || K.aspect !== E.aspect) { placerVueCorner(F, E, K); K.aspect = E.aspect; }
  c.pos.x = K.x; c.pos.y = K.y; c.pos.z = K.z;
  c.regard.x = K.x + Math.sin(K.a) * Math.cos(K.p) * 10; c.regard.z = K.z + Math.cos(K.a) * Math.cos(K.p) * 10; c.regard.y = K.y + Math.sin(K.p) * 10;
  c.fov = K.fov * (1 - (E.reduit ? 0 : T.serre * smooth(F.t, 0, T.s)));
  for (const q of AXES) c.pos[VITESSE[q]] = c.regard[VITESSE[q]] = 0;
}

/** Une image de la caméra de la fête (E.fete). */
function cameraFete(c, E, dt, coupe) {
  const T = FETE_TELE, F = E.fete, I = E.celebre, N = F.cadre ?? T, L = E.large ? N.large : N.debout, base = (E.fov0 * Math.PI) / 180;
  // le cadreur : il vise là où il est (la vitesse compense le retard du ressort)
  const w = T.w, r = c.regard, tx = I.x + ((I.vx ?? 0) * 2) / w, tz = I.z + ((I.vz ?? 0) * 2) / w;
  const S = (c.suivi ??= { x: 0, y: 0, z: 0 });
  if (coupe) { S.x = I.x; S.z = I.z; S.xv = I.vx ?? 0; S.zv = I.vz ?? 0; }
  else { ressortCritique(S, 'x', tx, w, dt); ressortCritique(S, 'z', tz, w, dt); }
  // sa place : là où elle l'attend ; quand il a fini, elle avance vers lui et tourne un peu, sans jamais s'arrêter d'un coup
  // (24/12 : et pendant sa course, elle recule devant lui, ou file à côté de lui : elle fait N.suit de son chemin)
  const u = smooth(F.t, -0.15, T.s), dx = F.x - F.fx, dz = F.z - F.fz, a = Math.atan2(dx, dz) + F.cote * N.tourne * u, d0 = Math.hypot(dx, dz) * (1 - N.avance * u), k = N.suit ?? 0;
  c.pos.x = F.fx + Math.sin(a) * d0 + (S.x - F.fx) * k; c.pos.z = F.fz + Math.cos(a) * d0 + (S.z - F.fz) * k; c.pos.y = F.h;
  // son zoom : il garde sa taille pendant qu'il court vers elle ; arrivé, l'angle de l'écran
  const vx = S.x - c.pos.x, vz = S.z - c.pos.z, D = Math.hypot(vx, vz) || 1, veut = clamp(2 * Math.atan((L.voit * (1 + (L.ouvre ?? 0) * (F.assis ?? 0))) / (2 * D)), (L.serre * Math.PI) / 180, base);
  if (coupe) { c.angle = veut; c.anglev = 0; } else ressortCritique(c, 'angle', veut, T.wZoom * 1.6, dt);
  c.fov = (c.angle * 180) / Math.PI;
  // la hauteur : le haut des têtes toujours à la même place dans l'image, qu'il coure, qu'il saute, à genoux ou avec les siens
  const y = Math.max(F.haut, N.haut ?? 0) - (N.baisse ?? 0) * (F.assis ?? 0) - L.tete * D * Math.tan(c.angle / 2);
  if (coupe) { S.y = y; S.yv = 0; } else ressortCritique(S, 'y', y, 6, dt);
  // en largeur, sa carte et « BUT » sont à gauche : lui, à droite du milieu (un plan de coupe : du côté qui lui laisse de l'air)
  const l = (L.tiers ?? (E.large ? N.tiers : 0)) * (F.cadre && !N.droite ? F.cote : 1) * Math.tan(c.angle / 2) * E.aspect, q = l / Math.sqrt(1 + l * l), p = 1 / Math.sqrt(1 + l * l);
  r.x = c.pos.x + vx * p + vz * q; r.z = c.pos.z + vz * p - vx * q; r.y = S.y;
  for (const k2 of AXES) c.pos[VITESSE[k2]] = c.regard[VITESSE[k2]] = 0;
}

/**
 * (25/12) Qui la caméra garde à l'image avec le ballon : celui qu'on tient (e, son équipe) ; mais dès que sa jambe s'arme pour une passe, celui
 * qui va la recevoir, et qu'on tiendra dans un instant. Avant, elle ne partait vers lui qu'avec le ballon : au téléphone, une passe sur cinq, il
 * commençait à jouer hors de l'écran, une demi-seconde. e null (à deux, en ligne : la même image pour les deux) : celui à qui la passe est
 * destinée, d'où qu'elle vienne. Écrit out { x, z, part (0 à 1 : ce qu'il compte) } ; place(i) : où est ce joueur. Renvoie out, ou null.
 */
export function quiSuivre(M, e, balle, place, out) {
  const b = M.balle, tenu = e != null ? M.controle[e] : b.possesseur, j = tenu != null ? M.joueurs[tenu] : null;
  const S = (j?.g && !j.g.fait ? j.g.donnees?.spec : null) ?? j?.demande?.spec, passe = S?.cible != null && !estFrappe(S.type) && M.joueurs[S.cible].e === j.e;
  const i = passe ? S.cible : e != null ? tenu : b.recepteur;
  if (i == null) return null;
  const P = place(i), d = Math.hypot(P.x - balle.x, P.z - balle.z);
  // (tant qu'il est dans le coup ; son gardien en main, ou le receveur d'une passe : d'aussi loin qu'il se prend)
  const loin = (e != null && M.mainG?.[e]?.on) || passe || b.recepteur === i ? SUIT.loin : SUIT.pres;
  if (d >= loin) return null;
  out.x = P.x; out.z = P.z; out.part = Math.min(1, (loin - d) / 3);
  return out;
}
const SUIT = { pres: 13, loin: 18 };

/** Un porteur pressé (adversaire à moins de 2 m) à moins de 8 m d'une ligne de but : le cadre se resserre. */
export function duelPresDuBut(M, porteur, ligne = 15) {
  if (!porteur) return false;
  if (ligne - Math.abs(porteur.p.z) > 8) return false;
  for (const o of M.joueurs) if (o.e !== porteur.e && !o.absent && Math.hypot(o.p.x - porteur.p.x, o.p.z - porteur.p.z) < 2) return true;
  return false;
}
