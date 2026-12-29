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
  -48, -107, 0, -48, -72, 8, -46, -51, 15, -45, -107, 30, -43, -63, -3, -41, -120, 2, -37, -74, -10, -35, -120, 30, -34, -82, 37,
  -26, -108, 44, -23, -108, -20, -16, -83, 47, -14, -107, -24, -8, -121, -15, -5, -107, 50, -4, -103, -26, -1, -121, -14, 3, -77, 48,
  4, -120, 42, 5, -107, 50, 8, -121, 37, 13, -69, -31, 15, -22, -42, 16, -105, -26, 31, -71, -34, 33, -22, -40, 40, -68, 47,
  44, -47, -38, 48, 5, -27, 49, -72, -35, 51, -20, -33, 66, -83, 53, 69, -106, 54, 75, -107, -30, 82, -74, 52, 90, -107, 59,
  94, -68, -38, 98, -121, -21, 101, -39, -27, 103, -108, -39, 104, -55, -35, 106, -82, 59, 106, -33, 6, 107, -65, 48, 108, -121, 50,
  110, -33, -4, 111, -108, 63, 111, -35, -16, 121, -103, -47, 122, -103, 63, 130, -74, 54, 130, -77, -45, 131, -108, -49, 132, -121, -36,
  132, -108, 62, 133, -68, 47, 136, -83, 58, 141, -107, -49, 141, -120, -37, 143, -121, 41, 146, -66, -40, 149, -70, 41, 150, -100, -49,
  151, -65, 31, 152, -120, 44, 153, -108, 56, 154, -83, 51, 162, -107, 52, 165, -63, -31, 166, -65, 20, 171, -100, 46, 171, -82, 38,
  171, -119, 17, 172, -118, -25, 172, -62, -19, 173, -83, -43, 176, -64, 5, 178, -105, -45, 178, -74, 23, 180, -118, 18, 184, -68, -30,
  185, -80, 23, 186, -104, 31, 186, -96, 31, 189, -102, -45, 190, -94, -45, 191, -79, -39, 193, -95, 23, 195, -78, 5, 196, -70, -24,
  198, -102, 14, 201, -76, -15, 202, -76, -25, 203, -93, 4, 203, -102, -34, 205, -92, -35, 208, -100, -16, 208, -100, -26, 209, -92, -26,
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
