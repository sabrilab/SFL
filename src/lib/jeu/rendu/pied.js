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
  -48, -107, 1, -48, -68, 16, -46, -62, 6, -45, -107, 28, -45, -45, 12, -43, -119, 5, -43, -54, 22, -43, -69, 25, -39, -121, 0,
  -39, -119, 26, -37, -79, -8, -36, -120, 27, -36, -70, 32, -29, -110, -13, -26, -85, 39, -25, -108, 39, -21, -86, -18, -12, -102, -21,
  -11, -109, -21, -9, -75, 43, -5, -109, 44, -4, -121, -14, 3, -121, 37, 5, -107, 45, 8, -121, 34, 11, -76, 45, 13, -67, -30,
  16, -31, -40, 18, -107, -21, 30, -64, -33, 33, -22, -39, 37, -55, -36, 42, -54, 42, 52, -44, -36, 54, -53, -36, 75, -109, -26,
  82, -37, 27, 84, -31, -26, 89, -109, 51, 94, -82, 52, 94, -108, -32, 99, -121, -22, 99, -80, -36, 99, -58, -34, 100, -73, 48,
  102, -39, -26, 105, -121, 43, 105, -33, 4, 108, -32, -6, 109, -108, 55, 111, -36, -16, 111, -121, 44, 114, -82, 52, 119, -74, 46,
  122, -103, -41, 129, -110, 49, 131, -110, -42, 131, -78, -40, 132, -70, -37, 135, -121, -34, 143, -84, 42, 149, -109, 41, 150, -120, 32,
  150, -102, 41, 150, -65, 14, 154, -78, 32, 160, -72, -36, 161, -99, -42, 168, -108, 30, 171, -106, -42, 171, -119, 10, 172, -67, -25,
  174, -70, -32, 175, -118, -25, 176, -85, -41, 177, -98, 26, 178, -69, 1, 179, -83, 20, 181, -118, 11, 183, -69, -14, 189, -73, -29,
  193, -102, -40, 193, -105, 14, 194, -82, 9, 196, -83, -36, 201, -76, -24, 202, -94, -37, 203, -81, -31, 205, -94, 1, 207, -81, -15,
  208, -102, -30, 208, -81, -24, 209, -101, -7, 212, -100, -23, 213, -94, -23,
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
