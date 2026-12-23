// La chaussure, telle qu'un ballon la touche (23/12, Bola : « une grosse passe de chantier sur le ballon, pour qu'il soit cohérent »). Le
// pied était vu comme une capsule de 4,2 cm, du talon à la pointe. Mesurée sur le maillage, elle est juste à 4 mm près pour l'intérieur,
// l'extérieur et la pointe ; mais le cou-de-pied monte 3 cm plus haut (sur une frappe, il entrait d'autant dans le ballon), la semelle
// descend 1,5 cm plus bas et le talon va 2 cm plus loin (un râteau, une talonnade passaient à côté).
//
// PEAU : les cent points du maillage (pied gauche) qu'un ballon peut toucher, à 2 mm près, de 13 à 16 cm de rayon. Le pied est à
// plat, vu de sa cheville, en millimètres : vers la pointe, vers le haut, vers l'extérieur de la jambe. Si la chaussure change, les
// refaire : tools/bola27/essais/chaussure.mjs les mesure et dit l'écart.
// (23/12, le soir : les crampons du personnage Bola, plus fins, et la chaussette sur le cou-de-pied. Le bout est 3 cm plus bas, l'extérieur
// 2 cm plus près : avec la table d'avant, la balle partait sans que le pied la touche)
const PEAU = [
  -64, -104, -5, -63, -60, -4, -61, -48, 4, -60, -105, 19, -59, -54, -7, -59, -50, 13, -58, -75, 20, -56, -105, -16, -55, -79, -20,
  -55, -58, -16, -50, -121, -10, -49, -48, 22, -49, -105, 27, -48, -69, 28, -48, -100, -24, -46, -121, 18, -42, -121, 21, -42, -99, 31,
  -39, -69, 31, -34, -72, -30, -34, -103, -28, -23, -100, 33, -17, -100, -33, -15, -121, -20, -11, -121, 21, -11, -121, -18, -6, -121, 14,
  -3, -76, -34, -2, -100, -34, 1, -49, 35, 6, -100, 31, 15, -100, -34, 27, -88, 29, 36, -74, -35, 40, -101, 28, 51, -98, -37,
  52, -103, -35, 56, -109, -24, 67, -107, 22, 69, -69, -39, 78, -110, 3, 81, -85, 30, 82, -101, -41, 89, -108, -37, 94, -72, -40,
  95, -105, 31, 99, -101, -45, 105, -77, 31, 114, -57, -23, 118, -56, -7, 121, -58, 4, 122, -104, -47, 123, -101, 38, 123, -121, 27,
  125, -121, -26, 130, -121, -33, 131, -81, -43, 131, -75, -39, 132, -77, 30, 133, -121, 28, 139, -90, 36, 141, -105, -48, 152, -83, -43,
  157, -105, 38, 159, -85, 33, 159, -101, 39, 161, -100, -50, 165, -78, -36, 168, -121, 16, 171, -77, 19, 171, -121, -43, 175, -74, 1,
  177, -121, -43, 180, -100, 37, 183, -84, 26, 188, -98, -47, 188, -82, -35, 190, -87, -40, 194, -106, 29, 194, -79, -25, 197, -121, -12,
  197, -78, -14, 202, -83, 15, 203, -97, 27, 205, -84, -30, 208, -100, -39, 210, -81, -6, 211, -92, -36, 213, -101, 18, 218, -97, -25,
  219, -90, -25, 219, -91, 10, 221, -88, -4, 222, -96, -4,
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
