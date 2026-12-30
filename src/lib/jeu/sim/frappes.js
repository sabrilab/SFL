// Les passes, les centres et les frappes au sol, dessinés à la main (22/12, Sabri : « atteindre un niveau FIFA », « une grosse
// compréhension du ballon, et de l'impact que chaque pied a sur le ballon »). Avant, un coup de pied jouait un clip : la jambe
// partait à son heure, pas à celle de la foulée ; une passe en pleine course arrêtait le joueur, une frappe tenue le figeait
// comme une statue.
//
// Ici, un coup de pied est le pas d'après. Quand on le demande, on cherche avec quel pied et dans combien de temps il tombe
// juste (choisirTir) :
//   · la balle sera à sa place devant lui (« ici » : vue du corps, x vers le pied qui frappe, z devant), en changeant son allure
//     de ce qu'un corps peut changer en ce temps-là, pas plus ;
//   · l'autre pied, le pied d'appui, se posera à côté d'elle juste avant (0,07 à 0,16 s, comme en vrai) : c'est la foulée en
//     cours qui dit lequel, on ne la casse pas ;
//   · le corps sera tourné comme il faut pour que cette surface de ce pied l'envoie là-bas (capFrappe) : le cap qui le fait le moins
//     tourner, ou celui d'où il a la balle à sa place (elle est à côté de lui : il s'ouvre vers elle, il ne recule pas).
// Plus on attend, moins on est difficile (attente) : un humain n'attend pas un demi-pas de plus pour un geste parfait.
// Le corps suit alors un trajet écrit d'avance (tracerTir, même forme que les dribbles : figures.js), recalé en route sur la
// balle, qui roule toujours librement (recalerTir) ; le rendu dessine les jambes, le buste et les bras sur la même horloge
// (rendu/frappes.js). Une balle qui arrive se joue de la même façon, sans contrôle : la remise.
//
//   surface   celle du pied (gestes-commandes.js) ; T : [au plus tôt, le bon rythme, au plus tard] le temps de l'élan (s) d'un
//             humain, Tia de l'IA ; arret : au plus tôt, arrêté (il faut un pas)
//   ici       [x, z] la balle au contact, vue du corps (m) ; jeu : [x, z derrière, z devant] ce qu'on accepte autour
//   allure    [k, au moins] sa vitesse au contact : k × celle d'avant ; garde : la part de l'angle de sa course qu'il garde
//             (le reste tourne vers le cap du contact) ; glisse : de combien il peut filer de côté au contact, en part de ce qu'il
//             avance (0,4 si rien n'est dit ; un ailier qui centre continue le long de sa ligne, le bassin déjà ouvert) ; apres :
//             [s, k] le geste rend la main s après, à k × cette vitesse
//   appui     [à côté, derrière] où se pose le pied d'appui par rapport à la balle (m), le long de son départ
//   tourne    [k, plus] (22/12) le corps s'enroule : après le contact, il tourne sur son appui de k × l'angle de la balle vu de lui, plus
//             tant de radians vers l'appui (une enroulée passe devant sa balle) ; 0,42 rad au plus pour une passe, qui rend vite la main
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { BALLON, PAS } from './constantes.js';
import { balleApres, hauteurApres } from './ballon.js';
import { cadence, clamp, enrouler } from './corps.js';
import { auPlan, corriger } from './figures.js';
import { appuiFoulee, phasePied } from './foulee.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

export const TIRS = {
  // la passe : dans la foulée, l'intérieur du pied ; il ne s'arrête pas pour la donner
  passe: { surface: 'interieur', T: [0.13, 0.17, 0.28], Tia: [0.17, 0.23, 0.34], arret: 0.2, ici: [0.13, 0.43], jeu: [0.15, 0.21, 0.1], allure: [0.94, 0.25], garde: 0.6, apres: [0.18, 0.97], appui: [0.29, 0.1], tourne: [0.6, 0] },
  uneDeux: { surface: 'interieur', T: [0.13, 0.16, 0.27], Tia: [0.17, 0.22, 0.32], arret: 0.19, ici: [0.13, 0.43], jeu: [0.15, 0.21, 0.1], allure: [0.96, 0.5], garde: 0.65, apres: [0.13, 1.05], appui: [0.29, 0.1], tourne: [0.45, 0] },
  // la passe puissante : le cou-de-pied à plat, tout l'élan
  passePuissante: { surface: 'coudepied', T: [0.17, 0.21, 0.3], Tia: [0.21, 0.26, 0.36], arret: 0.25, ici: [0.12, 0.49], jeu: [0.13, 0.18, 0.1], allure: [0.86, 0.6], garde: 0.4, apres: [0.26, 0.8], appui: [0.3, 0.14], tourne: [0.6, 0.06] },
  // la frappe : le grand armé, le corps qui se jette dedans, et la jambe qui l'emmène
  frappe: { surface: 'coudepied', T: [0.18, 0.22, 0.31], Tia: [0.22, 0.28, 0.37], arret: 0.27, ici: [0.12, 0.51], jeu: [0.13, 0.14, 0.1], allure: [0.82, 0.9], garde: 0.4, glisse: 0.5, apres: [0.33, 0.62], appui: [0.31, 0.14], tourne: [0.6, 0.1] },
  // l'enroulée : le corps contourne la balle, l'intérieur l'enveloppe
  finesse: { surface: 'interieur', T: [0.18, 0.22, 0.31], Tia: [0.22, 0.27, 0.36], arret: 0.26, ici: [0.16, 0.45], jeu: [0.13, 0.12, 0.1], allure: [0.8, 0.8], garde: 0.45, glisse: 0.5, apres: [0.34, 0.62], appui: [0.32, 0.14], tourne: [0.75, 0.3] },
  // le piqué : un coup sec sous la balle, il se redresse et s'arrête presque
  pique: { surface: 'sous', T: [0.14, 0.18, 0.28], Tia: [0.18, 0.23, 0.33], arret: 0.21, ici: [0.1, 0.44], jeu: [0.13, 0.18, 0.1], allure: [0.72, 0.2], garde: 0.35, apres: [0.18, 0.7], appui: [0.28, 0.08], tourne: [0.4, 0] },
  // la frappe à ras de terre : penché dessus, le pied d'appui à sa hauteur
  ras: { surface: 'coudepied', T: [0.17, 0.2, 0.3], Tia: [0.21, 0.26, 0.35], arret: 0.25, ici: [0.12, 0.46], jeu: [0.13, 0.13, 0.1], allure: [0.88, 0.8], garde: 0.35, apres: [0.27, 0.78], appui: [0.3, 0.07], tourne: [0.5, 0.08] },
  // (30/12, lot 52) le pointu : la balle devant lui, au bout du pied ; la jambe part sans s'armer, il ne ralentit presque pas
  pointu: { surface: 'pointe', T: [0.09, 0.15, 0.31], Tia: [0.13, 0.19, 0.35], arme: 0.06, arret: 0.16, ici: [0.09, 0.52], jeu: [0.13, 0.2, 0.14], allure: [0.95, 0.5], garde: 0.55, apres: [0.18, 0.92], appui: [0.27, 0.18], tourne: [0.25, 0] },
  // l'extérieur : la balle un peu à l'intérieur du pied, le genou qui rentre
  exterieur: { surface: 'exterieur', T: [0.16, 0.2, 0.3], Tia: [0.2, 0.25, 0.35], arret: 0.24, ici: [0.05, 0.48], jeu: [0.11, 0.13, 0.1], allure: [0.9, 0.6], garde: 0.55, apres: [0.27, 0.85], appui: [0.31, 0.15], tourne: [0.4, 0.12] },
  // les centres : le pied passe sous la balle, il se penche en arrière, la jambe croise haut devant lui
  centre: { surface: 'sous', T: [0.17, 0.21, 0.31], Tia: [0.21, 0.26, 0.36], arret: 0.26, ici: [0.16, 0.49], jeu: [0.13, 0.13, 0.1], allure: [0.8, 0.7], garde: 0.6, glisse: 0.75, apres: [0.34, 0.62], appui: [0.32, 0.16], tourne: [0.7, 0.24] },
  centreLobe: { surface: 'sous', T: [0.19, 0.23, 0.33], Tia: [0.23, 0.28, 0.38], arret: 0.28, ici: [0.15, 0.51], jeu: [0.13, 0.13, 0.1], allure: [0.68, 0.5], garde: 0.5, glisse: 0.7, apres: [0.35, 0.55], appui: [0.32, 0.18], tourne: [0.65, 0.16] },
  centreTendu: { surface: 'coudepied', T: [0.16, 0.19, 0.3], Tia: [0.2, 0.25, 0.35], arret: 0.25, ici: [0.14, 0.48], jeu: [0.13, 0.13, 0.1], allure: [0.88, 0.7], garde: 0.6, glisse: 0.75, apres: [0.29, 0.76], appui: [0.3, 0.12], tourne: [0.65, 0.18] },
  // la profondeur : la tête levée, la jambe qui accompagne longtemps dans la course du receveur
  profondeur: { surface: 'interieur', T: [0.16, 0.2, 0.3], Tia: [0.2, 0.25, 0.35], arret: 0.23, ici: [0.14, 0.45], jeu: [0.15, 0.21, 0.1], allure: [0.9, 0.35], garde: 0.55, apres: [0.22, 0.92], appui: [0.29, 0.12], tourne: [0.6, 0.03] },
  profondeurLobee: { surface: 'sous', T: [0.15, 0.18, 0.29], Tia: [0.19, 0.24, 0.34], arret: 0.22, ici: [0.12, 0.45], jeu: [0.13, 0.18, 0.1], allure: [0.78, 0.3], garde: 0.45, apres: [0.18, 0.85], appui: [0.29, 0.1], tourne: [0.5, 0] },
  profondeurTendue: { surface: 'interieur', T: [0.13, 0.16, 0.28], Tia: [0.17, 0.22, 0.33], arret: 0.2, ici: [0.13, 0.42], jeu: [0.15, 0.21, 0.1], allure: [0.95, 0.4], garde: 0.55, apres: [0.17, 0.95], appui: [0.29, 0.08], tourne: [0.55, 0] },
};

/** Du corps à la balle, la plus longue jambe tendue d'une frappe (m). */
export const PORTEE_JAMBE = 0.74;
/** Le plus long élan, lancé (s). */
const LONG = 0.36;
/** Ce qu'un corps change d'allure pendant l'élan (m/s², humain puis IA) ; au-delà, il se place d'abord. */
const POUSSEE = [13, 11];
/** … et vers l'avant, à l'allure s : la part qu'il lui en reste. */
const RESTE = (s) => clamp(1.3 - s / 7.5, 0.25, 1);
/** Ce qu'un corps tourne pendant l'élan (rad par s, plus un rien d'avance) ; au-delà, il se tourne d'abord. */
const TOURNE = [6, 0.3];
/** Le pied d'appui se pose tant de temps avant le contact (s, au moins et au plus) ; avance : jusqu'où il se pose devant les hanches (m). */
const POSE = { min: 0.06, max: 0.16, avance: 0.42, recule: 0.24 };

/**
 * (22/12) L'angle du corps au contact, de part et d'autre de la direction de la balle (rad ; [du côté du pied qui frappe, de
 * l'autre]). Personne ne se met dans l'axe de sa passe : l'intérieur du pied droit envoie la balle à gauche du corps, le
 * cou-de-pied vient d'une course en biais, l'extérieur l'envoie de l'autre côté. Le corps garde son cap s'il est dans cette
 * plage ; sinon il tourne jusqu'à son bord. Avant, il pivotait toujours face à la cible, et devait contourner la balle.
 */
const OUVERT = { interieur: [1.13, 0.35], coudepied: [0.6, 0.2], sous: [0.9, 0.25], exterieur: [0.1, 0.8], pointe: [0.3, 0.3] };
/** Le cap du corps au contact, le plus près de h, pour envoyer la balle au cap hc de cette surface de ce pied. */
export function capFrappe(h, hc, pied, surface) {
  if (pied === 'tete') return hc;
  const O = OUVERT[surface] ?? OUVERT.coudepied, e = enrouler(h - hc);
  return enrouler(hc + (pied === 1 ? clamp(e, -O[0], O[1]) : clamp(e, -O[1], O[0])));
}

const B = { x: 0, z: 0 }, Q = { x: 0, z: 0, ex: 0, ez: 0 }, S0 = { a: 0, tp: 0, garde: false, cout: 0 };

/**
 * Le point de la boîte « ici » le plus proche de (x, z) : Q.x, Q.z ; et ce qui manque : Q.ex, Q.ez. s : son allure (m/s). Arrêté ou
 * au pas, il ne la prend pas au bout de la jambe, assis en arrière : il fait le pas, et son poids passe sur l'appui. Lancé, il
 * allonge la jambe.
 */
function dansIci(F, x, z, s) {
  const loin = F.ici[1] - 0.1 + (F.jeu[2] + 0.1) * clamp((s - 0.6) / 3, 0, 1) + 0.08 * clamp((s - 4) / 3, 0, 1);
  Q.x = clamp(x, F.ici[0] - F.jeu[0], F.ici[0] + F.jeu[0]); Q.z = clamp(z, F.ici[1] - F.jeu[1], loin);
  Q.ex = x - Q.x; Q.ez = z - Q.z;
  return Q;
}

/**
 * Le pied d'appui pour un contact dans T s, à la vitesse v : quand il se pose (tp ; garde : il l'est déjà et le reste), et ce
 * que ça demande à la foulée (cout). x : sa phase ; cad : la cadence ; app : la part d'appui ; ecart : posé, à combien de sa
 * hanche il sera au contact (m).
 */
export function appuiPour(x, cad, app, v, T, ecart) {
  const loin = Math.max(0.1, (POSE.avance + POSE.recule) / Math.max(0.5, v)); // le temps qu'il porte sans rester derrière
  if (x < app) {
    // il porte déjà : il peut porter encore, si le corps n'est pas trop loin de lui au contact
    const a = x / cad + T, trop = Math.max(0, ecart - 0.33);
    // (sinon, un pas de plus : il décolle, passe devant et se pose ; il faut un quart de seconde)
    const tp = T - 0.09, pas = tp - (app - x) / cad * 0.5;
    const c2 = 1.2 + Math.max(0, 0.26 - pas) * 30;
    const c1 = (trop / 0.07) * (trop / 0.07);
    if (c1 <= c2) { S0.tp = -1; S0.a = a; S0.garde = true; S0.cout = c1; } else { S0.tp = tp; S0.a = 0.09; S0.garde = false; S0.cout = c2; }
    return S0;
  }
  // il est en l'air : il se pose bientôt ; on presse ce pas ou on le retient un peu
  const tl = (1 - x) / cad, haut = Math.min(POSE.max, loin), tp = clamp(tl, Math.max(0.03, T - haut), Math.max(0.03, T - POSE.min)), d = tl - tp;
  S0.tp = tp; S0.a = T - tp; S0.garde = false;
  S0.cout = (d > 0 ? d / 0.17 : -d / 0.1) * (d > 0 ? d / 0.17 : -d / 0.1);
  return S0;
}

const nouveau = () => ({ pied: 0, c: 1, T: 0, hc: 0, hb: 0, qx: 0, qz: 0, bx: 0, bz: 0, tp: 0, garde: false, cout: Infinity, x: 0, z: 0, lance: false, vn: 0, an: 0 });
const mieux = nouveau(), pire = nouveau();

/**
 * Le meilleur coup de pied possible maintenant : quel pied, dans combien de temps (T), le cap du corps au contact, où sera la
 * balle, quand se pose l'appui. attente : depuis quand il attend (s) ; plus il attend, moins il est difficile. mini : le temps
 * qu'il lui faut au moins (s) ; pied : celui qui est déjà derrière, prêt (l'élan est pris, il part plus vite) ; presse : un adversaire
 * sur lui (0 à 1), il joue au plus vite ; seul : ce pied-là et pas l'autre (au coup franc, il s'est placé pour lui). Renvoie le choix (ok : il part), ou, s'il n'y en a pas, le moins mauvais (ok faux) : x, z
 * est l'endroit où son corps doit aller.
 */
export function choisirTir(j, b, cible, commande, humain, attente = 0, mini = 0, pied = null, presse = 0, seul = null) {
  const F = TIRS[commande] ?? TIRS.passe, s0 = hypot(j.v.x, j.v.z), lance = s0 > 1.2;
  const [T0, Tb, T1] = humain ? F.T : F.Tia, Tn = Tb - (Tb - T0) * presse, hv = s0 > 0.4 ? atan2(j.v.x, j.v.z) : j.cap;
  // (à petits pas aussi, c'est la foulée qui dit quel pied porte)
  const marche = s0 > 0.45, cad = cadence(s0, true), app = appuiFoulee(s0), vn0 = Math.max(F.allure[0] * s0, F.allure[1]);
  const pousse = POUSSEE[humain ? 0 : 1] * (1 + 0.45 * clamp((attente - 0.2) / 0.5, 0, 1));
  // (lancé, il peut partir tout de suite d'un peu plus loin : la jambe part plus tôt, la balle au même moment)
  const debut = Math.max(mini, lance ? T0 : Math.max(T0, F.arret - (pied != null ? 0.05 : 0))), fin = Math.max(T1, F.arret + 0.08, lance ? LONG : 0), seuil = (humain ? 1.4 : 0.8) + (humain ? 7 : 5) * attente + 0.8 * presse;
  const souple = Math.min(1.2, 5 * attente), versBalle = atan2(F.ici[0], F.ici[1]);
  // (arrêté, le pied du côté de la balle : elle est à sa droite, il ne se tourne pas pour la jouer du gauche)
  const dx0 = (b.p.x - j.p.x) * cos(j.cap) - (b.p.z - j.p.z) * sin(j.cap), autre = lance ? 0 : 0.5 * clamp((Math.abs(dx0) - 0.04) / 0.08, 0, 1);
  mieux.cout = Infinity; pire.cout = Infinity;
  for (let p = 0; p < 2; p++) {
    if (seul != null && p !== seul) continue;
    const c = p === 0 ? 1 : -1, xO = phasePied(j.phase, 1 - p), xS = phasePied(j.phase, p);
    for (let T = debut; T <= fin + 1e-6; T += 2 * PAS) {
      if (hauteurApres(b, T) > 0.5) continue;
      balleApres(b, T, B);
      const hb = atan2(cible.x - B.x, cible.z - B.z), h1 = capFrappe(j.cap, hb, p, F.surface);
      // (deux caps possibles : celui qui le fait tourner le moins, et celui d'où la balle est le mieux à sa place. Elle est à côté de
      // lui : il ouvre le corps vers elle, il ne recule pas pour l'avoir devant)
      const h2 = capFrappe(atan2(B.x - j.p.x - 0.9 * j.v.x * T, B.z - j.p.z - 0.9 * j.v.z * T) - c * versBalle, hb, p, F.surface);
      for (let q = 0; q < 2; q++) {
        if (q === 1 && Math.abs(enrouler(h2 - h1)) < 0.12) break;
        const hc = q ? h2 : h1, rot = Math.abs(enrouler(hc - j.cap));
        // où il serait sans rien forcer : son élan, qui tourne un peu vers le cap du contact
        // (de côté ou à reculons, un corps ne garde pas l'allure d'une course droite)
        const an = lance ? enrouler(hv - hc) * F.garde : 0, kv = clamp(1.5 - Math.abs(an), 0, 1), vn = Math.min(vn0, 1.8 + 5.7 * kv * kv);
        const sh = sin(hc), ch = cos(hc), vx1 = sin(hc + an) * vn, vz1 = cos(hc + an) * vn;
        const rx = B.x - j.p.x - 0.5 * (j.v.x + vx1) * T, rz = B.z - j.p.z - 0.5 * (j.v.z + vz1) * T;
        dansIci(F, c * (rx * ch - rz * sh), rx * sh + rz * ch, s0);
        // (22/12) un corps lancé n'accélère plus guère : vers l'avant de sa course, ce qu'il lui reste ; de côté et pour freiner, tout.
        // Pressé juste après une touche en plein sprint, il bondissait à 10 m/s sur sa balle.
        const e = hypot(Q.ex, Q.ez), dv = lance ? enrouler(hv - hc) : 0, ea = lance ? c * Q.ex * sin(dv) + Q.ez * cos(dv) : 0, vite = ea > 0 && e > 0 ? 1 + (1 / RESTE(s0) - 1) * (ea / e) * (ea / e) : 1;
        const lim = (0.5 * pousse * T * T + 0.05) / vite, tour = TOURNE[0] * T + TOURNE[1];
        let k = (e / lim) * (e / lim) + 0.7 * (rot / tour) * (rot / tour);
        // (l'allure qu'il lui faudrait au contact, vue de son corps : on ne frappe ni en reculant ni en glissant de côté)
        const wx = 2 * ((B.x - j.p.x) * ch - (B.z - j.p.z) * sh - c * Q.x) / T - (j.v.x * ch - j.v.z * sh), wz = 2 * ((B.x - j.p.x) * sh + (B.z - j.p.z) * ch - Q.z) / T - (j.v.x * sh + j.v.z * ch);
        const recule = Math.max(0, -wz - 0.1), derive = Math.max(0, Math.abs(wx) - 0.6 - (F.glisse ?? 0.4) * Math.max(0, wz));
        const trop = Math.max(0, hypot(wx, wz) - 7.9);
        k += (2 * recule * recule + 0.6 * derive * derive) / (1 + 3 * souple) + 2 * trop * trop;
        const ux = (Q.x - F.ici[0]) / F.jeu[0], uz = Q.z > F.ici[1] ? (Q.z - F.ici[1]) / F.jeu[2] : (Q.z - F.ici[1]) / F.jeu[1];
        k += 0.12 * ux * ux + 0.12 * uz * uz + (pied != null && p !== pied ? 0.5 : 0) + (dx0 * c < 0 ? autre : 0);
        let A = null;
        if (marche) {
          // (le pied qui porte : il s'est posé une main devant le corps, presque sur sa ligne ; puis ce que le corps fait d'ici le
          // contact. Mesuré sur les jambes affichées ; s'il est en fait ailleurs, le rendu lui fait refaire un pas)
          const av = Math.min(0.15, 0.1 * s0) - s0 * xO / cad, cx = cos(j.cap), sx = sin(j.cap), fx = av * sin(hv) - c * 0.04 * cx, fz = av * cos(hv) + c * 0.04 * sx;
          const lx = fx * ch - fz * sh - ((B.x - j.p.x) * ch - (B.z - j.p.z) * sh - c * Q.x), lz = fx * sh + fz * ch - ((B.x - j.p.x) * sh + (B.z - j.p.z) * ch - Q.z);
          A = appuiPour(xO, cad, app, 0.5 * (s0 + vn), T, hypot(lx + c * 0.09, lz)); k += 0.6 * A.cout;
          // (la jambe qui frappe doit avoir le temps de partir derrière : encore au sol, il lui faut un septième de seconde)
          const quitte = xS < app ? (app - xS) / cad : xS > 0.86 ? (1 - xS + 0.12) / cad : 0, manque = Math.max(0, quitte + (F.arme ?? 0.12) - T);
          k += 8 * manque;
      }
      // (possible et assez facile : il part, au rythme le plus proche du bon ; sinon, le moins loin d'être possible dit où aller)
      const ok = e <= lim && rot <= tour && recule < 0.5 + souple && derive < 1.2 + souple && k <= seuil, dT = T > Tn ? (T - Tn) / (T1 - Tn) : (Tn - T) / Math.max(0.02, Tn - T0);
      const M = ok ? mieux : pire; if (ok) k += (T > Tn ? 1.1 : 0.3) * dT * dT; else k = e / T + 1.5 * rot + 0.8 * (recule + derive) + 0.3 * T;
      if (k >= M.cout) continue;
      M.cout = k; M.pied = p; M.c = c; M.T = T; M.hc = hc; M.hb = hb; M.qx = Q.x; M.qz = Q.z; M.bx = B.x; M.bz = B.z; M.lance = lance; M.vn = vn; M.an = an;
      M.tp = A ? A.tp : T - 0.11; M.garde = A ? A.garde : false;
      // (où son corps doit être au contact)
      M.x = B.x - sh * Q.z - ch * c * Q.x; M.z = B.z - ch * Q.z + sh * c * Q.x;
      }
    }
  }
  mieux.ok = true; pire.ok = false;
  // (30/12) trop haute pour son pied pendant tout ce temps, rien n'est possible : il va là où elle redescend, tourné vers sa cible. Avant, il
  // partait vers l'endroit de la dernière frappe manquée, la sienne ou celle d'un autre ; et à deux en ligne, si les deux appareils n'en avaient pas
  // la même en mémoire, les deux matchs se séparaient.
  if (mieux.cout === Infinity && pire.cout === Infinity) {
    let T = fin; while (T < 1.5 && hauteurApres(b, T) > 0.5) T += 0.05;
    balleApres(b, T, B); const h = atan2(cible.x - B.x, cible.z - B.z), p = seul ?? pied ?? 1;
    pire.pied = p; pire.c = p === 0 ? 1 : -1; pire.T = T; pire.hc = pire.hb = h; pire.qx = F.ici[0]; pire.qz = F.ici[1]; pire.bx = B.x; pire.bz = B.z;
    pire.tp = T - 0.11; pire.garde = false; pire.lance = lance; pire.vn = vn0; pire.an = 0; pire.x = B.x - sin(h) * F.ici[1]; pire.z = B.z - cos(h) * F.ici[1];
  }
  return mieux.cout < Infinity ? mieux : pire;
}

/**
 * Une balle au sol qui n'est pas encore là : où et quand il la rencontrera au plus tôt sans se presser plus qu'il ne peut
 * (x, z : où aller ; t : dans combien de temps). Faux si elle ne passera pas à sa portée d'ici 1,3 s.
 */
export function rejoindreTir(j, b, cible, commande, out) {
  const F = TIRS[commande] ?? TIRS.passe;
  let best = Infinity;
  for (let T = 0.2; T <= 1.3; T += 0.05) {
    balleApres(b, T, B);
    const hb = atan2(cible.x - B.x, cible.z - B.z), sh = sin(hb), ch = cos(hb);
    const x = B.x - sh * F.ici[1], z = B.z - ch * F.ici[1], vm = Math.max(0, hypot(x - j.p.x - j.v.x * T * 0.4, z - j.p.z - j.v.z * T * 0.4)) / T;
    const k = T + 1.6 * Math.max(0, vm - 3.2);
    if (k < best) { best = k; out.x = x; out.z = z; out.t = T; out.v = vm; }
  }
  return best < 4;
}

/** Ce que le corps peut encore se décaler en route, en tout (m) : au-delà, c'est la jambe qui va chercher la balle, ou il la manque. */
const BOUGE = 0.2;
const e0 = { x: 0, z: 0 }, e1 = { x: 0, z: 0 };
/** Du monde au repère du geste (x vers le pied qui frappe, z devant, au cap h). */
function vers(c, h, x, z, out) { const s = sin(h), k = cos(h); out.x = c * (k * x - s * z); out.z = s * x + k * z; return out; }

/**
 * La fiche et le trajet d'un coup de pied choisi : les données du geste (D : { F, c, x0, z0, h0, plan… }, comme un dribble).
 * Le corps passe de sa vitesse à celle qui le met exactement à sa place au contact ; après, il continue, vers son stick.
 */
export function tracerTir(j, C, commande, spec) {
  const F0 = TIRS[commande] ?? TIRS.passe, { T, c, hc } = C, duree = T + F0.apres[0], n = Math.round(duree / PAS);
  const D = { F: null, nom: commande, tir: true, spec, pied: C.pied, c, x0: j.p.x, z0: j.p.z, h0: hc, dcap: 0, out: 0, s0: hypot(j.v.x, j.v.z), plan: null, dit: -1, k: 0, tenu: false, perdu: null, bouge: 0 };
  const P = { n, out: 0, s0: D.s0, x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
  // (l'allure : de la sienne à celle qui l'amène pile au contact, puis celle de la sortie)
  vers(c, hc, j.v.x, j.v.z, e0); const v0x = e0.x, v0z = e0.z;
  vers(c, hc, C.bx - j.p.x, C.bz - j.p.z, e0);
  const v1x = (2 * (e0.x - C.qx)) / T - v0x, v1z = (2 * (e0.z - C.qz)) / T - v0z, v1 = hypot(v1x, v1z);
  const a1 = v1 > 0.3 ? atan2(v1x, v1z) : 0, it = j.int, pousse = it && (it.allure ?? 0) > 0.3 && (it.dx || it.dz);
  const as = pousse ? c * enrouler(atan2(it.dx, it.dz) - hc) : a1 * 0.6, beta = c * enrouler(C.hb - hc);
  const a2 = a1 + clamp(enrouler(as - a1), -0.6, 0.6) * 0.7, v2 = clamp(v1, 0.3, 6.5) * F0.apres[1], v2x = sin(a2) * v2, v2z = cos(a2) * v2;
  const cap0 = c * enrouler(j.cap - hc), tour = F0.tourne, borne = F0.apres[0] < 0.23 ? 0.42 : 0.85;
  // (22/12) il s'enroule autour de sa balle : le corps continue de tourner sur l'appui, vers où elle part et un peu au-delà ; son stick le retient ou l'emmène
  const cap2 = clamp(tour[0] * beta - tour[1] + 0.3 * (v2 > 1 ? a2 : 0), -borne, borne);
  const doux = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  let x = 0, z = 0;
  for (let i = 0; i <= n; i++) {
    const t = i * PAS, tm = t + PAS / 2;
    P.x[i] = x; P.z[i] = z;
    P.cap[i] = t < T ? cap0 * (1 - doux(t / (0.92 * T))) : cap2 * doux((t - T) / (F0.apres[0] + 0.05));
    const u = doux(Math.min(1, tm / T)), w = tm > T ? doux((tm - T) / F0.apres[0]) : 0;
    x += (v0x + (v1x - v0x) * u + (v2x - v1x) * w) * PAS; z += (v0z + (v1z - v0z) * u + (v2z - v1z) * w) * PAS;
  }
  // (la somme des pas n'est pas tout à fait l'intégrale : le reste, moins d'un centimètre, est rendu en route)
  auPlan(P, T, e1); corriger(P, 0, T, e0.x - C.qx - e1.x, e0.z - C.qz - e1.z);
  D.plan = P;

  // le pied d'appui : à côté de la balle, un peu en retrait, hors du chemin de la jambe et de la balle
  const sb = sin(beta), cb = cos(beta), vT = v1, a = C.garde ? Math.max(0, T - 0.08) : T - C.tp; // (gardé : s'il était encore en l'air, il se pose tout de suite)
  let ox = C.qx - cb * F0.appui[0] - sb * F0.appui[1], oz = C.qz + sb * F0.appui[0] - cb * F0.appui[1];
  ox = clamp(ox, -0.4, -0.02); oz = clamp(oz, -0.22, POSE.avance - 0.02 - vT * a);
  // (à portée de sa hanche, le genou encore plié, quand il se pose comme au contact : sinon la jambe d'appui est tendue comme un piquet)
  const hx = ox + 0.1, lx = hx + v1x * a, lz = oz + v1z * a, kp = Math.min(1, 0.39 / (hypot(lx, lz) || 1)), kc = Math.min(1, 0.35 / (hypot(hx, oz) || 1));
  ox += (kp - 1) * lx; oz += (kp - 1) * lz; if (kp === 1) { ox += (kc - 1) * hx; oz += (kc - 1) * oz; }
  const pointe = clamp((beta / DEG) * 0.55, -38, 25), quitteO = C.garde ? Math.min(duree + 1, T + Math.min(0.2, 0.35 / Math.max(0.6, vT))) : C.tp + clamp(0.95 / Math.max(0.6, vT), 0.2, vT < 1.6 ? 9 : 0.4);
  const decolleS = Math.max(0, Math.min(C.garde ? T - 0.16 : C.tp - 0.01, T - 0.14));
  const xS = phasePied(j.phase, C.pied);
  D.F = {
    tir: commande, T, duree, cap: beta, vT, garde: C.garde, lance: C.lance, entree: { x: xS, s: D.s0 },
    touches: [{ t: T, pied: 'S', surface: F0.surface, ici: [C.qx, C.qz] }],
    appuis: {
      S: [[-1, decolleS, C.qx * 0.5, -0.2, 0, 0]],
      O: [C.garde ? [-1, quitteO, ox, oz, pointe, 0, T] : [C.tp, quitteO, ox, oz, pointe, pointe * 0.5, T]],
    },
    passages: {}, fin: { pied: 'S', phase: 0.86 }, phase: [[0, xS > 0.86 ? xS - 1 : xS], [T, 0.68], [duree, 0.87]],
  };
  return D;
}

/**
 * En route : la balle n'est pas tout à fait où on l'attendait, ou il a été bousculé. Le corps se recale sans à-coup, de ce
 * qu'il peut (de moins en moins près du contact) ; un écart dans la boîte ne se corrige pas, la jambe s'en charge. Renvoie la distance du corps à la balle
 * au contact (m) si rien ne change plus.
 */
export function recalerTir(j, g, b) {
  const D = g.donnees, F = TIRS[D.nom] ?? TIRS.passe, T = g.impact, reste = T - g.t;
  balleApres(b, reste, B);
  auPlan(D.plan, g.t, e0); auPlan(D.plan, T, e1);
  // (vu du corps au contact : là où il sera d'après son trajet, compté depuis là où il est vraiment)
  vers(D.c, D.h0, B.x - j.p.x, B.z - j.p.z, Q0); Q0.x -= e1.x - e0.x; Q0.z -= e1.z - e0.z;
  const T0 = D.F.touches[0].ici;
  // (la place d'abord choisie, sauf ce que la boîte permet)
  const jx = F.jeu[0] * 0.5, jz = 0.05;
  const qx = clamp(Q0.x, Math.max(F.ici[0] - F.jeu[0], T0[0] - jx), Math.min(F.ici[0] + F.jeu[0], T0[0] + jx));
  const qz = clamp(Q0.z, Math.max(F.ici[1] - F.jeu[1], T0[1] - jz), Math.min(F.ici[1] + F.jeu[2], T0[1] + jz));
  let ex = Q0.x - qx, ez = Q0.z - qz; const e = hypot(ex, ez), max = Math.min(2 * reste * reste, BOUGE - D.bouge);
  if (e > 0.02 && reste > 0.05 && max > 0) {
    const k = Math.min(1, max / e); ex *= k; ez *= k; D.bouge += e * k;
    corriger(D.plan, g.t, T, ex, ez); Q0.x -= ex; Q0.z -= ez;
  }
  T0[0] = Q0.x; T0[1] = Q0.z;
  // (un corps devant lui le retient : ce qu'il perd sur son trajet, m/s, et où sera la balle si ça continue)
  if (D.lx != null) { vers(D.c, D.h0, j.p.x - D.lx, j.p.z - D.lz, eR); D.mx += 0.25 * ((e0.x - D.ex - eR.x) / PAS - D.mx); D.mz += 0.25 * ((e0.z - D.ez - eR.z) / PAS - D.mz); } else { D.mx = 0; D.mz = 0; }
  D.lx = j.p.x; D.lz = j.p.z; D.ex = e0.x; D.ez = e0.z; D.manque = hypot(Q0.x + D.mx * reste, Q0.z + D.mz * reste);
  return hypot(Q0.x, Q0.z);
}
const Q0 = { x: 0, z: 0 }, eR = { x: 0, z: 0 };

/** Le rayon de la balle, pour ceux qui dessinent. */
export const RAYON = BALLON.R;
