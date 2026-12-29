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
  -48, -107, 1, -47, -69, 7, -46, -52, 14, -45, -107, 29, -43, -71, -2, -41, -120, 2, -37, -119, 29, -37, -79, -9, -35, -77, 35,
  -28, -121, 25, -25, -108, 41, -22, -102, -19, -21, -109, -19, -16, -86, 45, -15, -108, 45, -11, -121, -12, -8, -75, 45, -4, -120, -16,
  -3, -106, -24, 0, -121, -11, 3, -120, 41, 6, -107, 48, 8, -121, 35, 11, -76, 47, 13, -67, -31, 16, -31, -40, 31, -72, -32,
  37, -106, -22, 41, -20, -36, 44, -46, -38, 64, -83, 47, 67, -65, 44, 72, -55, 41, 78, -107, 50, 82, -37, 27, 84, -31, -26,
  84, -82, 51, 85, -67, -35, 94, -110, -32, 99, -110, 54, 99, -121, -20, 104, -82, 53, 107, -121, 45, 109, -103, 56, 119, -73, 46,
  119, -110, 53, 122, -103, -41, 124, -82, 49, 126, -38, -10, 128, -71, -39, 130, -103, 49, 131, -110, -42, 135, -121, -34, 143, -83, 42,
  149, -108, 41, 150, -120, 32, 150, -56, 14, 155, -84, -42, 160, -59, -33, 160, -105, -43, 162, -73, 27, 167, -108, 32, 168, -100, 33,
  169, -106, -43, 170, -56, -25, 170, -119, 11, 171, -58, 9, 172, -118, -25, 172, -54, -13, 174, -82, -42, 177, -79, 22, 179, -118, 12,
  183, -62, 4, 184, -96, 23, 185, -71, -35, 185, -63, -29, 189, -102, -41, 189, -61, -22, 190, -105, 16, 191, -77, 11, 191, -78, -37,
  196, -66, -14, 197, -94, 10, 197, -66, -23, 198, -93, -37, 199, -75, -31, 203, -73, -14, 203, -73, -23, 204, -103, -5, 204, -102, -30,
  205, -92, -5, 205, -92, -30, 208, -100, -22, 208, -92, -22,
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
