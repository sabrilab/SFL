// La garde du défenseur (22/12, Bola : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta dans la dynamique et le
// rig »). Devant un porteur, un défenseur ne court pas : bas sur ses jambes, un pied devant l'autre, il glisse de côté et recule en
// restant face à la balle, sans jamais croiser les pieds. Ici, ce que son corps sait faire en garde ; le dessin est dans
// rendu/duels.js, les pas dans rendu/jambes.js (ctx.garde).
//
//   · il pousse vers où il veut aller, d'où qu'il vienne (pasGarde) : aller et retour, sans arc de cercle ; à l'arrêt, le pied du
//     côté où il va se lève le premier, l'autre pousse (premierPasGarde) ;
//   · il s'arrête et il repart de l'autre côté sur le pied du côté où il allait : ce pied va se poser loin, tout de suite, et prend
//     le freinage (pasDeFrein) ;
//   · ses pas sont courts et vifs (cadenceGarde) ; de côté, le pied qui suit se pose plus tôt que d'une moitié de foulée
//     (decalageGarde) : il revient près de l'autre sans le rejoindre.
//
// Ce que les pas doivent savoir de lui, gardé sur le joueur : gCote (de quel côté il est ouvert : 1 vers sa gauche, donc le pied droit
// devant, -1 vers sa droite), gLat (où il va : 1 vers sa gauche, -1 vers sa droite, 0 droit devant ou derrière), gX et gZ (la vitesse qu'il veut), gA (l'accélération qu'il y met), gFrein (il freine : son pied est parti).
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { CORPS as C } from './constantes.js';
import { atan2, cos, hypot, sin } from './maths.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const enrouler = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export const GARDE = {
  pousse: 11, frein: 13,       // m/s² : il se lance, il s'arrête ou repart de l'autre côté
  premier: 1.9, main: 1.35,    // pour celui qu'une main dirige : son premier appui, autant de fois plus fort jusqu'à 1,4 m/s ; et son freinage
  leve: 0.66,                  // la phase du pied qui se lève au départ…
  pied: 0.5, lance: 1.2,       // … et celle du pied qui va prendre un freinage de plus de 1,2 m/s
  presse: 1.2, finit: 10,      // foulées/s : de combien, en plus, sa foulée se presse pour l'y mener ; et comme elle finit de se presser (1/s, sur ce qu'il lui reste)
};

/**
 * Les foulées par seconde en garde à la vitesse v : deux pas par foulée, courts ; aucune à l'arrêt. (23/12) Elles ne montent plus
 * au-delà de 2,6 m/s : celui qui se met en garde en pleine course freine à petits pas vifs, il ne pédale pas (4,6 foulées par
 * seconde à 7 m/s : la cuisse passait devant en deux images).
 */
export const cadenceGarde = (v) => (1.7 + 0.42 * Math.min(v, 2.6)) * Math.min(1, v / 0.4);
/** La pose du pied droit dans la foulée (0 : celle du gauche) ; lat : 1 quand il va vers sa gauche, -1 vers sa droite, 0 droit. */
export const decalageGarde = (lat) => 0.5 - 0.12 * lat * Math.abs(lat);

/** Est-il en garde ? (La même réponse pour la simulation et pour le rendu.) Un porteur, quand il protège sa balle : bouclier.js. Le gardien aussi se déplace ainsi (23/12) ; son dessin est à lui (rendu/gardien-corps.js). */
export const enGarde = (j, balle) => j.mode === 'loco' && (balle ? !!j.bq : !!j.int?.contenir);

const phaseDe = (j, pied) => { const x = j.phase - (pied ? decalageGarde(j.gLat) : 0); return x - Math.floor(x); };
/** Le pied du côté du cap h (0 gauche, 1 droit) : vers l'avant, celui de devant ; en arrière, celui de derrière. */
function piedVers(j, h) {
  const d = enrouler(h - j.cap), a = Math.abs(d);
  return a > 0.5 && a < 2.64 ? (d > 0 ? 0 : 1) : (a < 1) === j.gCote > 0 ? 1 : 0;
}
/** Il part vers h, d'un arrêt ou d'un freinage : le pied de ce côté se lève, l'autre pousse. */
function premierPasGarde(j, h) {
  const pied = piedVers(j, h);
  j.gLat = sin(h - j.cap); j.gFrein = 0; j.immobile = 0; j.gPas = 0;
  j.phase = (GARDE.leve + (pied ? decalageGarde(j.gLat) : 0)) % 2;
}
/**
 * Lancé, il s'arrête ou repart ailleurs : le pied du côté où il allait se lève tout de suite, s'il était posé, pour aller prendre le freinage.
 * (29/12) En pressant un peu le pas (presseGarde) : sa foulée sautait d'un coup de presque une demi-foulée, le pied en l'air se retrouvait posé et la jambe claquait.
 */
function pasDeFrein(j) {
  const pied = piedVers(j, atan2(j.v.x, j.v.z)), x = phaseDe(j, pied);
  j.gPas = x < GARDE.pied ? GARDE.pied - x : 0;
  j.gFrein = 1;
}
/**
 * (29/12) De combien sa foulée se presse pour ce pied-là (foulées/s en plus), dans ce pas de calcul. Un peu, et de moins en moins : à
 * 3,2 foulées par seconde de plus, la jambe en l'air passait quatre fois plus vite que celle d'un coureur.
 */
export function presseGarde(j, dt) { const q = Math.min(GARDE.presse, j.gPas * GARDE.finit); j.gPas = j.gPas - q * dt < 0.004 ? 0 : j.gPas - q * dt; return q; }

/**
 * Un pas de simulation en garde : sa vitesse (j.v) va vers celle qu'il veut (vers hv, à vc m/s ; null : s'arrêter), tout droit.
 * acc : ce qui lui reste de jambes (1 : tout). Rend la vitesse.
 */
export function pasGarde(j, hv, vc, acc, repos, dt) {
  const s0 = hypot(j.v.x, j.v.z), wx = hv == null ? 0 : sin(hv) * vc, wz = hv == null ? 0 : cos(hv) * vc;
  // il s'ouvre du côté où il va ; droit devant ou en arrière, il garde son côté (en sortant de sa course : le pied de devant y reste)
  if (!j.gCote) { const vl = j.v.x * cos(j.cap) - j.v.z * sin(j.cap), x = j.phase - Math.floor(j.phase); j.gCote = Math.abs(vl) > 0.8 ? Math.sign(vl) : x > 0.3 && x < 0.8 ? 1 : -1; }
  else if (j.gLat * j.gCote < -0.45 && s0 > 0.7) j.gCote = -j.gCote;
  // ce qu'il doit perdre de son élan (m/s), et le pied qui s'en charge
  const perd = s0 > 0.05 ? s0 - (wx * j.v.x + wz * j.v.z) / s0 : 0;
  if (hv != null && s0 < 0.5 && (j.immobile > repos || j.gFrein)) premierPasGarde(j, hv);
  else if (perd > GARDE.lance) { if (!j.gFrein && s0 > 1) pasDeFrein(j); }
  else if (perd < 0.5 * GARDE.lance && s0 > 0.6) j.gFrein = 0;
  const va = s0 > 0.3 && (hv == null || perd > 0.6) ? atan2(j.v.x, j.v.z) : hv;
  j.gLat += ((va == null ? 0 : sin(va - j.cap)) - j.gLat) * Math.min(1, 12 * dt);
  j.gX = wx; j.gZ = wz; j.gA = GARDE.pousse;
  const dx = wx - j.v.x, dz = wz - j.v.z, d = hypot(dx, dz);
  if (d < 1e-6) return s0;
  // (il freine plus fort qu'il ne pousse : la part de son élan qui s'oppose à ce qu'il veut)
  const contre = s0 > 0.05 ? clamp(-(dx * j.v.x + dz * j.v.z) / (d * s0), 0, 1) : 0;
  const main = (j.int?.stickHumain ?? 0) > 0.5;
  const a = j.gA = (GARDE.pousse * j.k.vif * (j.heurt > 0 ? C.heurt.a : main && s0 < 1.4 ? GARDE.premier : 1) * (1 - contre) + GARDE.frein * (main ? GARDE.main : 1) * contre) * acc, k = Math.min(1, (Math.min(a, j.int?.souple ? 7 * d + 1 : 99) * dt) / d);
  j.v.x += dx * k; j.v.z += dz * k;
  return hypot(j.v.x, j.v.z);
}
