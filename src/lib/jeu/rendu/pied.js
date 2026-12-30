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
  -47, -76, 18, -46, -62, 6, -45, -45, 12, -44, -111, 19, -44, -78, -1, -43, -54, 23, -43, -109, -3, -43, -76, 28, -39, -109, 32,
  -37, -119, -2, -33, -121, -3, -29, -80, -15, -29, -121, 32, -26, -85, 42, -25, -109, 42, -21, -111, -19, 31, -72, -33, 33, -22, -40,
  37, -108, -22, 43, -46, -39, 50, -19, -33, 75, -83, 51, 81, -73, 50, 83, -37, 28, 85, -111, -30, 90, -111, 55, 97, -36, -26,
  98, -75, -38, 98, -53, -34, 99, -121, -20, 106, -121, -26, 106, -82, 56, 107, -121, 46, 111, -110, 59, 114, -112, -39, 117, -82, 55,
  120, -43, -25, 121, -74, 49, 122, -72, -40, 124, -103, -43, 126, -67, 40, 129, -37, -10, 132, -112, 52, 134, -111, -44, 138, -121, -36,
  141, -87, -44, 141, -52, 14, 143, -110, 48, 147, -84, 44, 151, -69, 31, 151, -121, 28, 154, -120, 34, 163, -69, -39, 164, -99, -46,
  168, -55, 7, 168, -67, 21, 169, -85, -44, 170, -59, -31, 172, -109, 34, 173, -100, 34, 174, -108, -45, 177, -55, -20, 178, -118, -26,
  181, -60, -28, 182, -81, 24, 183, -56, -5, 183, -65, 11, 185, -118, 13, 189, -96, 24, 189, -105, 24, 190, -80, 18, 194, -94, -42,
  194, -103, -42, 195, -80, -38, 198, -71, -24, 199, -75, -33, 200, -77, 5, 202, -103, 11, 202, -104, -38, 202, -93, 11, 203, -93, -38,
  209, -104, -31, 210, -104, -5, 211, -92, -4, 213, -102, -22, 213, -91, -22, -16, -86, 46, -14, -112, 45, -13, -110, -23, -9, -121, -16,
  -4, -120, -18, -2, -110, -24, 1, -121, -12, 2, -76, 48, 4, -121, 42, 5, -110, 49, 10, -121, 36, 13, -67, -31, 16, -31, -40,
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
