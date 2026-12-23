// Le gardien en main (23/12, Bola : « la possibilité aussi de contrôler le gardien »).
//
//   · Il a la balle dans les mains : c'est lui qu'on tient. Le stick le fait marcher dans sa surface, la balle contre lui ; Passe
//     la lance à la main au partenaire visé, les touches des ballons en l'air et de la frappe la dégagent au pied, loin. Sans rien
//     pendant une seconde et demie, ou au bout de cinq et demie, il relance tout seul, comme celui de l'IA.
//   · L'autre équipe attaque : une touche (l'action « gardien ») le prend en main, ses quatre joueurs de champ défendent seuls. Le
//     stick le déplace en pas chassés dans sa surface, face à la balle ; lâché, il se replace tout seul sur l'angle. L'action
//     « plonger », du côté du stick (gardien.js) : la balle est déjà frappée, il part tout de suite, sans temps de réaction ; pas
//     encore, il pousse un pas d'appel de ce côté et part avec elle ; rien ne vient en 0,22 s, il plonge dans le vide. Du bon côté,
//     ses mains vont à la balle ; du mauvais, il est battu. Sans rien faire, il lit et arrête comme d'habitude : le tenir n'est
//     jamais pire que le laisser. (Tirs cadrés encaissés, mesurés sur 240 tirs : 15 à 29 % sans rien faire, 5 % du bon côté au bon
//     moment, 33 à 41 % trop tôt, 77 % et plus du mauvais côté.)
//   · La main revient à un joueur de champ : la même touche, ou changer de joueur ; la balle reprise par les nôtres ; la balle
//     partie loin.
//
// L'état : m.mainG[équipe] = { on, loin }. Quand on le tient, m.controle[équipe] est sa place : le chevron, la caméra et la carte
// le montrent comme n'importe quel joueur tenu.
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { CORPS as C, PAS, TERRAIN, butDe } from './constantes.js';
import { hypot } from './maths.js';

/** Les réglages (m, m/s, s). */
export const GARDIEN = {
  repos: 0.15,               // le stick est lâché sous cette allure
  v: 3.6, course: 5.4,       // en pas chassés ; au sprint
  marche: 2.1,               // la balle dans les mains
  bord: 0.4, ligne: 0.35,    // il reste à tant du bord de sa surface, et devant sa ligne
  seul: 1.5, tient: 5.5,     // la balle dans les mains : il relance seul après tant sans rien, ou après tant en tout
  propose: 12, retire: 14.5, // la touche se montre quand la balle est à moins de tant de son but ; elle s'efface au-delà de tant
  rend: 16.5, rendT: 0.8,    // la balle à plus de tant de son but depuis tant : la main revient à un joueur de champ
  plonge: { attend: 0.22, pousse: 3, x: 1.3, y: 0.55, t: 0.36 }, // plonger avant le tir : l'appel dure tant au plus, à tant de m/s ; parti pour rien, où vont ses mains, en combien de temps
};
/** Les actions qui lancent la balle qu'il a dans les mains : à la main, ou au pied. */
const A_LA_MAIN = new Set(['passe', 'profondeur']), AU_PIED = new Set(['centre', 'lob', 'frappe', 'finesse', 'lobFrappe', 'exterieur']);
export const lanceDe = (type) => (A_LA_MAIN.has(type) ? 'main' : AU_PIED.has(type) ? 'pied' : null);

export const mainsVides = () => [{ on: false, loin: 0 }, { on: false, loin: 0 }];

/** Le gardien de l'équipe e, s'il y en a un. */
export const gardienDe = (m, e) => { const k = m.joueurs[e * 5]; return k && k.gardien && !k.absent ? k : null; };

/** À combien de son but est la balle (m, le long du terrain). */
const aBut = (m, e) => Math.abs(m.balle.p.z - butDe(e));

/** Peut-on prendre le gardien de l'équipe e : l'autre équipe a la balle, ou l'a touchée la dernière, et elle vient (vu : la touche est déjà montrée). */
export function gardienPossible(m, e, vu = false) {
  const b = m.balle;
  if (m.duel || m.phase !== 'jeu' || !gardienDe(m, e) || (b.garde != null && m.joueurs[b.garde].e === e)) return false;
  const q = b.possesseur ?? b.dernier;
  if (q == null || m.joueurs[q].e === e || (b.recepteur != null && m.joueurs[b.recepteur].e === e)) return false;
  return aBut(m, e) < (vu ? GARDIEN.retire : GARDIEN.propose);
}

/** La touche : le prendre, ou le rendre. */
export function basculerGardien(m, e) {
  const G = m.mainG[e];
  if (G.on) { G.on = false; m.ev('gardienMain', { e, on: false }); return; }
  if (!gardienPossible(m, e, true)) return;
  G.on = true; G.loin = 0;
  m.ev('gardienMain', { e, on: true });
}

/** Une fois par pas : la balle est repartie loin, il rend la main. Vrai si on le tient encore. */
export function tientGardien(m, e) {
  const G = m.mainG[e];
  if (!G.on) return false;
  G.loin = aBut(m, e) > GARDIEN.rend ? G.loin + PAS : 0;
  if (G.loin > GARDIEN.rendT || !gardienDe(m, e)) G.on = false;
  return G.on;
}

/** Le stick est-il poussé ? */
export const pousse = (src) => !!src && (src.allure ?? 0) > GARDIEN.repos;

/** Le stick le déplace à v m/s au plus ; au bord de sa surface et devant sa ligne, il glisse le long. */
export function deplacer(k, src, v) {
  const it = k.int, zb = butDe(k.e), dedans = -Math.sign(zb);
  let x = src.dx, z = src.dz;
  const l = hypot(x, z) || 1; x /= l; z /= l;
  const rx = k.p.x, rz = k.p.z - zb, r = hypot(rx, rz) || 1, dehors = (x * rx + z * rz) / r;
  // (le bord s'approche en douceur : il ralentit sur le dernier demi-mètre)
  const R = TERRAIN.surface - GARDIEN.bord, f = Math.min(1, Math.max(0, (R - r) / 0.5));
  if (dehors > 0) { x -= (rx / r) * dehors * (1 - f); z -= (rz / r) * dehors * (1 - f); }
  const recule = z * dedans, g = Math.min(1, Math.max(0, (rz * dedans - GARDIEN.ligne) / 0.4));
  if (recule < 0) z *= g;
  const n = hypot(x, z);
  if (n < 0.05) { it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; return; }
  const w = v * Math.min(1, src.allure) * n;
  it.dx = x / n; it.dz = z / n; it.allure = Math.min(1, w / C.vTrot); it.sprint = Math.min(1, Math.max(0, (w - C.vTrot) / (C.vSprint - C.vTrot)));
}
