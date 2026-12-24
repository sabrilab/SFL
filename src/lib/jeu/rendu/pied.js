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
const PEAU = [
  -60, -85, 3, -59, -62, 7, -59, -109, 8, -59, -109, 2, -58, -79, 13, -56, -62, -3, -52, -29, 5, -52, -35, -5, -51, -80, -7,
  -50, -108, -10, -49, -108, 21, -48, -24, -10, -47, -121, -8, -44, -108, 25, -42, -121, 21, -41, -24, -21, -38, -24, 24, -32, -102, -19,
  -31, -25, -30, -27, -25, 32, -18, -107, -24, -14, -41, 32, -14, -121, -19, -12, -26, -38, -10, -120, 23, -10, -102, 27, -6, -121, 18,
  9, -41, 34, 12, -103, -30, 23, -103, 29, 30, -40, -34, 48, -103, -34, 60, -105, 31, 61, -108, -17, 67, -107, -37, 79, -103, 34,
  85, -57, -34, 85, -85, -38, 95, -80, 33, 99, -108, 35, 104, -109, -42, 108, -74, 32, 111, -121, 25, 112, -121, -28, 113, -74, -40,
  113, -120, 30, 116, -121, -34, 117, -120, 30, 118, -103, 36, 121, -109, -44, 122, -61, -32, 130, -79, 32, 133, -70, 27, 135, -109, 34,
  136, -70, -37, 137, -84, -42, 145, -60, -21, 150, -84, 30, 150, -60, 4, 151, -109, 32, 154, -65, 14, 155, -74, 25, 159, -69, -31,
  159, -121, 22, 162, -121, -39, 163, -121, 19, 165, -106, -43, 166, -101, 27, 167, -83, -37, 168, -64, -10, 173, -78, 20, 175, -78, -33,
  175, -69, -23, 175, -69, 8, 178, -105, 21, 182, -69, -4, 185, -121, -10, 189, -98, 14, 189, -104, 14, 190, -73, 1, 195, -82, 6,
  196, -82, -25, 198, -97, -26, 198, -102, -26, 199, -77, -13, 201, -82, -20, 202, -102, -1, 203, -82, -7, 205, -102, -14, 205, -87, -14,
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
