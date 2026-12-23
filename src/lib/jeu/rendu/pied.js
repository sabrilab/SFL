// La chaussure, telle qu'un ballon la touche (23/12, Bola : « une grosse passe de chantier sur le ballon, pour qu'il soit cohérent »). Le
// pied était vu comme une capsule de 4,2 cm, du talon à la pointe. Mesurée sur le maillage, elle est juste à 4 mm près pour l'intérieur,
// l'extérieur et la pointe ; mais le cou-de-pied monte 3 cm plus haut (sur une frappe, il entrait d'autant dans le ballon), la semelle
// descend 1,5 cm plus bas et le talon va 2 cm plus loin (un râteau, une talonnade passaient à côté).
//
// PEAU : les cent points du maillage (Ch38_Shoes, pied gauche) qu'un ballon peut toucher, à 2 mm près, de 13 à 16 cm de rayon. Le pied est à
// plat, vu de sa cheville, en millimètres : vers la pointe, vers le haut, vers l'extérieur de la jambe. Si la chaussure change, les
// refaire : tools/bola27/essais/chaussure.mjs les mesure et dit l'écart.
const PEAU = [
  -69, -75, -4, -69, -50, -4, -67, -77, 14, -66, -52, 15, -61, -96, 5, -58, -80, 29, -58, -76, -27, -57, -95, -19, -57, -9, 9,
  -56, -9, -10, -55, -53, -28, -53, -98, 21, -53, -56, 31, -49, 7, -9, -47, -15, -27, -47, 5, -19, -44, 4, 19, -43, -82, 38,
  -43, -20, 32, -40, -1, 26, -38, -7, -30, -34, -77, -39, -29, -119, -24, -29, -82, 42, -28, -25, -38, -27, -121, 25, -24, -33, 47,
  -23, -121, -22, -23, -121, 27, -23, -119, -28, -16, -121, 18, -12, -28, 49, -11, -1, -32, -3, -77, -39, -2, -38, 53, 1, -27, -46,
  5, 0, -33, 7, -1, 38, 14, -12, -45, 17, -83, 45, 17, -75, -37, 17, -66, 50, 25, -43, 54, 31, -15, -44, 52, 10, 12,
  55, -11, 60, 56, 7, -26, 58, 8, 30, 60, 10, 22, 61, 12, -5, 62, -2, -37, 66, -100, 37, 69, -58, -42, 71, -70, 57,
  76, 8, 14, 78, -10, 50, 85, -2, -23, 88, -86, 56, 93, -73, 58, 95, -2, -13, 97, -7, 32, 104, -4, 4, 118, -92, -40,
  119, -87, 60, 119, -68, 57, 124, -121, 35, 130, -121, 43, 131, -121, -28, 134, -122, -22, 140, -72, -46, 140, -61, -41, 147, -82, -48,
  156, -70, 55, 157, -87, 56, 161, -93, -46, 161, -50, 36, 174, -57, 43, 175, -74, -46, 186, -79, 47, 187, -67, 46, 190, -109, 22,
  190, -60, -39, 191, -52, -30, 195, -107, 32, 195, -105, -36, 195, -47, 1, 198, -104, -35, 202, -70, -40, 203, -54, -29, 216, -69, 30,
  216, -58, 24, 220, -54, -20, 223, -55, 13, 224, -76, 20, 225, -63, -25, 225, -53, -11, 227, -74, -24, 230, -64, 14, 234, -71, -6,
  234, -62, -6,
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
