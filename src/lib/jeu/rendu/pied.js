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
const PEAU = [
  -53, -110, 8, -52, -110, 0, -49, -110, 30, -47, -68, 17, -46, -62, 6, -45, -45, 12, -44, -111, -7, -43, -54, 23, -43, -120, 2,
  -43, -76, 28, -42, -110, 36, -39, -120, 24, -36, -120, 30, -29, -80, -15, -26, -78, 40, -26, -121, 25, -22, -102, -19, -21, -112, -19,
  -16, -86, 46, -14, -112, 45, -13, -110, -23, -9, -121, -16, -4, -120, -18, -2, -110, -24, 1, -121, -12, 2, -76, 48, 4, -121, 42,
  5, -110, 49, 10, -121, 36, 13, -67, -31, 16, -31, -40, 31, -72, -33, 33, -22, -40, 37, -65, 45, 37, -55, -38, 52, -44, -37,
  56, -16, -30, 75, -83, 51, 81, -73, 50, 82, -37, 29, 84, -113, -30, 85, -67, -36, 86, -33, -27, 89, -112, 55, 97, -121, -20,
  97, -53, -34, 98, -80, -37, 100, -103, 58, 101, -73, 51, 105, -82, 56, 105, -121, 43, 107, -121, 49, 110, -111, 59, 112, -113, -39,
  115, -82, 55, 121, -103, -42, 128, -73, 46, 130, -113, 52, 130, -75, -41, 131, -113, -43, 134, -121, -36, 142, -58, 27, 144, -82, 45,
  148, -121, 28, 151, -120, 35, 153, -42, -19, 154, -49, -30, 155, -83, -44, 158, -47, 12, 159, -63, -38, 160, -99, -45, 160, -42, -1,
  161, -44, -23, 164, -82, -43, 164, -60, 22, 168, -100, 35, 168, -111, 35, 169, -109, -44, 172, -44, -13, 172, -55, -33, 174, -118, -25,
  176, -49, 3, 178, -67, 19, 178, -57, 12, 179, -106, -44, 179, -118, 16, 181, -49, -21, 183, -79, -41, 185, -57, -29, 189, -52, -13,
  190, -108, 18, 191, -95, 19, 191, -75, 13, 194, -61, -4, 197, -106, -37, 197, -60, -23, 197, -105, 12, 198, -93, -38, 199, -73, -31,
  202, -93, 5, 203, -70, -13, 203, -70, -23, 205, -106, -4, 205, -92, -30, 206, -92, -3, 207, -105, -22, 208, -103, -22, 208, -91, -22,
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
