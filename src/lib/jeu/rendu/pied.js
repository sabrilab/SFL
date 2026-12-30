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
  -48, -74, 8, -47, -60, 15, -47, -79, 18, -45, -109, 19, -43, -109, -3, -42, -63, -3, -39, -109, 32, -37, -81, -9, -37, -119, -1,
  -36, -74, 34, -33, -121, -3, -31, -121, 29, -21, -111, -19, -21, -87, -19, -17, -82, 44, -15, -109, 45, -4, -121, -15, -3, -104, -24,
  -1, -121, 40, 2, -79, 48, 6, -108, 48, 8, -121, 35, 8, -108, -23, 29, -56, -36, 31, -70, -32, 37, -65, 44, 44, -46, -38,
  56, -15, -30, 65, -84, 47, 66, -64, 44, 79, -108, 50, 83, -37, 27, 85, -111, -29, 90, -78, -35, 97, -35, -26, 98, -88, 54,
  99, -70, 46, 100, -121, -23, 100, -109, 55, 101, -59, -35, 106, -121, 43, 106, -83, 53, 112, -121, 44, 114, -112, -38, 119, -71, 44,
  119, -89, 53, 120, -44, -25, 121, -110, 53, 124, -105, -41, 125, -79, -40, 130, -35, -10, 134, -111, -42, 138, -121, -35, 139, -88, -42,
  140, -52, 13, 142, -69, 32, 144, -121, 29, 147, -87, 41, 153, -109, 41, 154, -120, 31, 163, -92, -43, 164, -107, -44, 166, -55, -23,
  168, -55, 5, 170, -92, 31, 172, -103, 31, 176, -68, -33, 178, -118, -25, 180, -108, 26, 180, -57, 1, 181, -60, -28, 182, -66, 9,
  182, -55, -7, 184, -118, 11, 184, -106, -42, 188, -58, -22, 191, -89, -41, 193, -88, 15, 193, -62, -6, 195, -106, 15, 197, -73, -31,
  198, -65, -15, 202, -104, -37, 203, -73, -24, 204, -84, 1, 206, -103, 1, 206, -84, -32, 208, -79, -14, 209, -104, -31, 209, -81, -24,
  209, -104, -7, 213, -102, -23, 213, -94, -15,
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
