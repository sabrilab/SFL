// La chaussure, telle qu'un ballon la touche (23/12, Bola : « une grosse passe de chantier sur le ballon, pour qu'il soit cohérent »). Le
// pied était vu comme une capsule de 4,2 cm, du talon à la pointe. Mesurée sur le maillage, elle est juste à 4 mm près pour l'intérieur,
// l'extérieur et la pointe ; mais le cou-de-pied monte 3 cm plus haut (sur une frappe, il entrait d'autant dans le ballon), la semelle
// descend 1,5 cm plus bas et le talon va 2 cm plus loin (un râteau, une talonnade passaient à côté).
//
// PEAU : les quelque cent points du maillage (pied gauche) qu'un ballon peut toucher, à 2 mm près, de 13 à 16 cm de rayon. Le pied est à
// plat, vu de sa cheville, en millimètres : vers la pointe, vers le haut, vers l'extérieur de la jambe. Si la chaussure change, les
// refaire : tools/bola27/essais/chaussure.mjs les mesure et dit l'écart.
// (23/12, le soir : les crampons du personnage Bola, plus fins, et la chaussette sur le cou-de-pied. Le bout est 3 cm plus bas, l'extérieur
// 2 cm plus près : avec la table d'avant, la balle partait sans que le pied la touche)
const PEAU = [
  -65, -102, -5, -64, -62, -3, -61, -101, 19, -60, -55, 13, -55, -86, -20, -54, -59, -18, -54, -98, -20, -50, -121, -10, -49, -74, 29,
  -47, -59, 27, -46, -121, 19, -43, -98, 31, -42, -86, 32, -41, -86, -27, -40, -121, 21, -33, -70, -30, -32, -102, -28, -22, -99, 32,
  -21, -42, 35, -15, -121, -20, -14, -99, -32, -11, -121, -15, -10, -121, 20, -8, -42, -36, -6, -121, 18, 0, -42, 38, 6, -97, 30,
  14, -94, -33, 16, -40, -37, 19, -42, 34, 30, -94, 27, 63, -100, -34, 70, -95, -38, 71, -106, -25, 82, -70, -36, 91, -100, -43,
  92, -101, 31, 101, -77, -39, 111, -78, 28, 113, -99, 37, 113, -61, -22, 116, -106, -46, 118, -61, -5, 118, -100, -49, 121, -62, 6,
  123, -121, 28, 124, -121, -26, 127, -121, -32, 129, -121, 30, 132, -78, 26, 134, -84, -42, 135, -104, -51, 140, -100, 41, 142, -85, 32,
  148, -100, -53, 158, -102, 42, 160, -121, 12, 163, -85, 29, 165, -85, -37, 167, -99, -53, 170, -79, -19, 171, -121, 15, 171, -107, 37,
  175, -121, -44, 175, -82, 17, 178, -99, 41, 189, -86, -32, 191, -103, -49, 191, -99, -50, 193, -83, 5, 193, -106, 33, 194, -98, 36,
  196, -84, -12, 198, -121, -14, 198, -86, 13, 199, -103, 33, 205, -94, -43, 205, -98, 30, 206, -102, -44, 211, -97, -41, 215, -91, -31,
  215, -99, -33, 216, -102, 21, 218, -96, -31, 219, -93, 15, 221, -91, 2, 222, -91, -10, 223, -98, -1, 224, -95, 1,
].map((x) => x / 1000);
const NB = PEAU.length;

/** L'axe du pied, sous la cheville (m) : les surfaces de contact (rendu/jambes.js, SURFACES_PIED) se comptent dessus. */
export const AXE = -0.082;

/**
 * Un ballon de rayon r vient toucher le pied, son centre sur la droite (ox, oy, oz) + k·(dx, dy, dz), repère du pied, d unitaire du pied
 * vers le ballon : k au moment où il le touche, sans y entrer.
 */
export function toucheEn(ox, oy, oz, dx, dy, dz, r) {
  let k = -1;
  for (let i = 0; i < NB; i += 3) {
    const x = PEAU[i] - ox, y = PEAU[i + 1] - oy, z = PEAU[i + 2] - oz, l = x * dx + y * dy + z * dz, d = l * l - x * x - y * y - z * z + r * r;
    if (d > 0) k = Math.max(k, l + Math.sqrt(d));
  }
  return k;
}
/** Le point de la peau le plus près de (x, y, z), repère du pied : écrit dans out, et sa distance (m). */
export function peauPres(x, y, z, out) {
  let m = Infinity, n = 0;
  for (let i = 0; i < NB; i += 3) { const a = PEAU[i] - x, b = PEAU[i + 1] - y, c = PEAU[i + 2] - z, d = a * a + b * b + c * c; if (d < m) { m = d; n = i; } }
  out.x = PEAU[n]; out.y = PEAU[n + 1]; out.z = PEAU[n + 2];
  return Math.sqrt(m);
}
const p = { x: 0, y: 0, z: 0 };
/** Le ballon (centre en (x, y, z), repère du pied) est dans le pied : de combien il avance le long de d pour en sortir (m ; 0 : il n'y est pas). */
export function sortie(x, y, z, dx, dy, dz, r) {
  let s = 0;
  for (let n = 0; n < 4; n++) {
    const a = x + s * dx, b = y + s * dy, c = z + s * dz;
    if (peauPres(a, b, c, p) >= r - 0.0005) break;
    const u = p.x - a, v = p.y - b, w = p.z - c, l = u * dx + v * dy + w * dz;
    s += Math.max(0.0005, l + Math.sqrt(Math.max(0, l * l - u * u - v * v - w * w + r * r)));
  }
  return s;
}
/** Tous les points de la peau, un par un (repère du pied, m). */
export function peau(f) { for (let i = 0; i < NB; i += 3) f(PEAU[i], PEAU[i + 1], PEAU[i + 2]); }
