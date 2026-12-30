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
// (24/12 : le crampon redessiné, tools/bola27/modele/crampon.py : le bout plus haut et arrondi, la tige plus basse)
// (29/12 : le crampon monté sur la forme d'un vrai pied, tools/bola27/modele/reel/ : le cou-de-pied plus haut, la pointe pleine, le talon rond)
// (30/12 : la chaussure en pente ; de 20 mm derrière la cheville à 30 mm devant, les points d'avant sont gardés, justes à 1,3 mm : ceux de la nouvelle
// mesure faisaient sauter la jambe du talon-talon d'une image à l'autre, 48° au lieu de 43°)
const PEAU = [
  -48, -74, 8, -47, -67, 16, -47, -79, 18, -45, -45, 12, -44, -111, 19, -43, -54, 22, -43, -109, -3, -43, -79, 28, -42, -63, -3,
  -39, -109, 32, -37, -119, -1, -37, -81, -9, -33, -121, -3, -29, -82, -14, -29, -121, 31, -29, -111, -14, -26, -81, 40, -25, -109, 41,
  -16, -86, 45, -13, -104, -22, -12, -110, -22, -4, -111, 47, -4, -121, -15, 2, -79, 48, 3, -121, 40, 6, -108, 48, 8, -108, -23,
  8, -121, 35, 13, -67, -31, 28, -50, -36, 31, -71, -32, 33, -27, -38, 37, -65, 44, 45, -55, -37, 53, -46, -36, 56, -16, -31,
  65, -84, 47, 79, -108, 50, 85, -30, -27, 85, -111, -29, 90, -78, -35, 94, -41, 25, 95, -83, 53, 99, -69, 46, 100, -121, -23,
  100, -109, 55, 104, -39, -27, 106, -121, 43, 107, -55, -33, 109, -88, 55, 112, -121, 44, 114, -112, -38, 119, -71, 44, 119, -88, 53,
  121, -110, 53, 124, -105, -41, 125, -79, -40, 127, -34, -11, 134, -111, -42, 138, -121, -34, 142, -81, 41, 142, -110, 44, 144, -93, -42,
  151, -121, 25, 153, -120, 31, 154, -50, 7, 161, -61, 16, 163, -104, 36, 164, -68, -34, 170, -92, 32, 174, -56, -27, 174, -100, -46,
  177, -52, -14, 178, -118, -26, 180, -55, 2, 181, -106, 28, 182, -90, -46, 182, -64, 11, 183, -106, -45, 183, -56, -22, 184, -118, 13,
  186, -64, -31, 192, -62, -24, 194, -88, 18, 195, -106, 18, 198, -69, -5, 199, -87, -40, 201, -80, -33, 202, -104, -39, 204, -73, -14,
  204, -85, 3, 207, -103, 3, 209, -82, -24, 209, -80, -14, 210, -95, -31, 210, -95, -6, 212, -104, -15, 213, -102, -23,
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
