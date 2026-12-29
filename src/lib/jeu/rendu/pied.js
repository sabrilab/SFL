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
  -48, -107, 1, -47, -68, 17, -46, -62, 6, -45, -107, 29, -45, -45, 12, -43, -54, 22, -43, -119, 5, -43, -76, 27, -39, -121, 0,
  -36, -120, 28, -29, -80, -15, -29, -110, -14, -26, -85, 41, -25, -108, 41, -13, -102, -22, -12, -109, -22, -8, -75, 45, -4, -109, 47,
  -4, -121, -15, -3, -106, -24, 3, -121, 40, 6, -107, 48, 8, -121, 35, 11, -76, 47, 13, -67, -31, 16, -31, -40, 17, -107, -22,
  31, -72, -32, 33, -22, -39, 37, -65, 44, 45, -54, -37, 64, -83, 47, 82, -37, 27, 84, -31, -26, 84, -110, -29, 85, -67, -35,
  89, -109, 52, 94, -82, 52, 97, -24, -10, 97, -53, -33, 99, -121, -22, 100, -73, 48, 102, -39, -26, 105, -121, 43, 105, -33, 4,
  109, -108, 55, 111, -121, 44, 114, -82, 52, 119, -74, 46, 122, -103, -41, 124, -43, -11, 129, -110, 49, 131, -110, -42, 131, -78, -40,
  134, -83, 46, 135, -121, -34, 147, -72, 30, 149, -108, 41, 150, -120, 32, 159, -101, 37, 160, -72, -38, 165, -69, 13, 167, -66, -30,
  168, -108, 32, 171, -106, -43, 171, -119, 10, 172, -97, -44, 174, -118, -25, 176, -85, -42, 178, -68, 2, 179, -83, 22, 181, -118, 12,
  182, -103, -43, 186, -97, 22, 188, -72, -29, 189, -77, -36, 193, -102, -41, 193, -105, 16, 194, -82, 10, 201, -74, -24, 201, -103, -38,
  202, -94, -38, 203, -80, -32, 206, -94, 2, 207, -80, -14, 208, -102, -31, 208, -79, -24, 209, -101, -6, 209, -93, -31, 212, -100, -23,
  213, -93, -23,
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
