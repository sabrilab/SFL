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
  -48, -107, 1, -47, -69, 7, -47, -68, 17, -45, -107, 29, -45, -45, 12, -43, -61, 24, -43, -71, -2, -43, -119, 5, -40, -119, -1,
  -39, -121, 0, -37, -79, -9, -36, -120, 28, -35, -77, 35, -26, -85, 41, -21, -86, -19, -21, -109, -19, -15, -108, 45, -5, -107, 47,
  -4, -121, -15, -3, -103, -24, 0, -121, 39, 1, -76, 47, 8, -121, 35, 13, -67, -31, 16, -106, 47, 16, -31, -40, 17, -107, -22,
  31, -72, -32, 33, -22, -39, 37, -65, 44, 44, -46, -38, 50, -19, -32, 64, -83, 47, 67, -65, 44, 82, -37, 27, 84, -110, -30,
  89, -109, 52, 96, -36, -26, 96, -75, -37, 97, -53, -33, 99, -103, 56, 99, -121, -20, 99, -110, 55, 100, -73, 49, 105, -121, -25,
  105, -82, 54, 105, -33, 5, 108, -121, 46, 108, -32, -5, 109, -108, 57, 111, -36, -16, 112, -45, 14, 115, -82, 54, 119, -74, 48,
  120, -108, 55, 120, -72, -39, 121, -103, -42, 131, -110, -43, 134, -83, 48, 138, -120, -35, 146, -77, 39, 147, -121, 35, 150, -108, 44,
  156, -86, -44, 160, -72, -39, 166, -69, 15, 166, -66, -31, 168, -108, 35, 169, -100, 35, 170, -106, -46, 170, -118, -29, 176, -85, -45,
  180, -72, 12, 180, -118, 12, 180, -83, 25, 181, -68, -5, 187, -104, 25, 188, -72, -31, 192, -94, -44, 192, -102, -44, 195, -82, -40,
  195, -82, 13, 197, -75, -4, 200, -104, 12, 201, -95, 13, 201, -103, -40, 201, -74, -24, 202, -94, -40, 203, -80, -33, 207, -80, -13,
  208, -79, -24, 209, -103, -4, 209, -93, -31, 210, -94, -3, 212, -100, -23, 212, -102, -23, 213, -93, -23,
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
