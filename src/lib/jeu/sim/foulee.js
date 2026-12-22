// Où sont les pieds dans la foulée, et le contact annoncé d'un pied avec la balle (21/12, Sabri : « une grosse
// compréhension du ballon et de l'impact que chaque pied a sur le ballon », « pas un bug de physique bizarre »).
//
// Une touche de balle n'a plus lieu « parce que la balle est à portée » : elle a lieu quand le pied qui avance arrive
// vraiment dessus. En course, un pied passe devant le corps une fois par foulée, juste avant de se poser ; sa course
// devant les hanches est mesurée dans les clips (marche, trot, course moyenne, course : tools/jeu-clips.mjs) et résumée
// ici par une courbe. La conduite (gestes.js) y lit deux choses : quand un pied va croiser la balle, et quand poser la
// prochaine balle pour qu'un pied la trouve.
//
// Le contact est annoncé d'avance (j.ct) : le pied, la surface, l'instant, l'endroit et la direction où part la balle. Le
// rendu (rendu/jambes.js) y mène ce pied pendant les centièmes qui précèdent, au lieu de deviner après coup.
import { hypot } from './maths.js';
import { cadence } from './corps.js';

/** L'avancée du milieu du pied devant les hanches (m), en fin de pas en l'air : phase du pied de 0,6 à 1 (1 : la pose). */
const AVANCEE = [-0.3, -0.2, -0.09, 0.03, 0.15, 0.25, 0.31, 0.32, 0.24];
/** Du milieu du pied à la peau de la balle touchée de la pointe : le bout de la chaussure. */
export const BOUT = 0.17;
/** Le rayon de la balle pour les contacts : celui qu'on voit (rendu), un peu plus que BALLON.R. */
export const RC = 0.14;

/** La phase d'un pied (0 gauche, 1 droit) : 0 il se pose, vers 0,3 il quitte le sol, 1 il se repose. */
export function phasePied(phase, pied) {
  const x = phase - (pied ? 0.5 : 0);
  return x - Math.floor(x);
}
/** La part de la foulée où le pied porte, à la vitesse s. */
export const appuiFoulee = (s) => (s < 1.9 ? 0.48 : s < 3.4 ? 0.34 : s < 4.8 ? 0.27 : 0.22);
/** L'avancée du milieu du pied (m) à la phase x (0,6 à 1), à la vitesse s. */
export function avancee(x, s) {
  const u = Math.max(0, Math.min(7.999, (x - 0.6) / 0.05)), i = Math.floor(u);
  const k = s < 1.8 ? 1.25 : s < 2.6 ? 0.88 : Math.min(1.08, 0.88 + 0.07 * (s - 2.6));
  return k * (AVANCEE[i] + (AVANCEE[i + 1] - AVANCEE[i]) * (u - i));
}

/**
 * Annonce le contact d'un pied avec la balle : t (temps du monde), pied (0 gauche, 1 droit), surface (rendu/jambes.js
 * SURFACES_PIED), x y z (le centre de la balle au contact), dx dz (la direction où le pied la pousse, unitaire : celle de
 * l'impulsion, le pied est de l'autre côté), vx vz (sa vitesse après, que le pied accompagne un instant).
 * tient (0, sauf un pied qui reste sur la balle : la semelle d'un dribble, sim/dribbles.js) : combien de temps le contact dure.
 * L'objet est gardé d'un contact à l'autre (aucune allocation en jeu).
 */
export function annoncer(j, t, pied, surface, x, y, z, dx, dz, vx = 0, vz = 0) {
  const c = (j.ct ??= { t: -9, pied: 0, surface: 'avant', x: 0, y: 0, z: 0, dx: 0, dz: 1, vx: 0, vz: 0, n: 0, tient: 0 });
  c.tient = 0; c.t = t; c.pied = pied; c.surface = surface; c.x = x; c.y = y; c.z = z; c.dx = dx; c.dz = dz; c.vx = vx; c.vz = vz; c.n++;
  return c;
}

/** La surface du pied qui pousse la balle vers (dx, dz) : dessus, intérieur, extérieur, ou semelle pour la ramener. */
export function surfacePour(j, pied, dx, dz, sin, cos) {
  const f = dx * sin + dz * cos, g = dx * cos - dz * sin; // devant, à gauche (repère du cap)
  const dehors = pied === 0 ? g : -g;
  // (la ramener tout droit, ou vers l'arrière de son côté : la semelle, dessus ; vers l'autre côté : le crochet, l'intérieur)
  if (f < -0.8 || (f < -0.3 && dehors > 0)) return 'semelle';
  return dehors > 0.42 ? 'exterieur' : dehors < -0.42 ? 'interieur' : f < 0 ? 'semelle' : 'avant';
}

/** La surface qui reçoit une balle : l'intérieur du pied, ou l'extérieur si elle vient franchement de ce côté-là. */
export function surfaceControle(j, pied, dx, dz, sin, cos) {
  const f = dx * sin + dz * cos, g = dx * cos - dz * sin, dehors = pied === 0 ? g : -g;
  if (f < -0.5) return 'avant';
  return dehors > 0.6 ? 'exterieur' : 'interieur';
}

/**
 * Dans combien de temps la balle, au sol, sera au pied de j (à portee m du corps), ou au plus près s'il ne va pas jusque-là ;
 * 0 : elle y est ; -1 : elle ne s'approche pas (ou plus).
 */
export function arrivee(b, j, portee) {
  const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, vx = b.v.x - j.v.x, vz = b.v.z - j.v.z;
  const d2 = rx * rx + rz * rz; if (d2 <= portee * portee) return 0;
  const vv = vx * vx + vz * vz, rv = rx * vx + rz * vz;
  if (vv < 0.04 || rv >= 0) return -1;
  const disc = rv * rv - vv * (d2 - portee * portee);
  return disc >= 0 ? (-rv - Math.sqrt(disc)) / vv : -rv / vv;
}

/** Dans combien de temps ce pied sera à la phase xv (s), à la vitesse s, balle au pied. */
export function tempsPhase(j, pied, xv, s) {
  const d = xv - phasePied(j.phase, pied);
  return (d - Math.floor(d)) / Math.max(0.2, cadence(s, true));
}
export const vitesseCorps = (j) => hypot(j.v.x, j.v.z);
