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
// (24/12 : le bout bombé et 1 cm plus court, `chausser` de personnage-bola.js)
const PEAU = [
  -65, -102, -5, -63, -58, -1, -61, -101, 19, -61, -62, 17, -57, -100, -16, -57, -39, 2, -55, -71, -19, -55, -86, -20, -50, -121, -10,
  -50, -30, -11, -49, -103, -21, -46, -121, 19, -46, -80, 30, -43, -98, 31, -40, -121, 21, -40, -25, 28, -40, -69, 32, -32, -102, -28,
  -31, -34, -32, -30, -86, -31, -27, -26, 38, -22, -99, 32, -18, -29, 41, -17, -27, -39, -15, -121, -20, -11, -121, -15, -10, -121, 20,
  -8, -98, -33, -6, -121, 18, -5, -42, 41, 3, -42, -40, 6, -97, 30, 12, -39, 40, 14, -94, -33, 17, -27, -41, 30, -94, 27,
  70, -95, -38, 72, -106, -19, 73, -103, -35, 82, -70, -36, 91, -100, -43, 92, -101, 31, 110, -83, 32, 113, -98, 37, 116, -105, -46,
  118, -98, -49, 123, -67, -34, 123, -121, 28, 124, -121, 23, 124, -121, -26, 127, -121, -32, 129, -121, 30, 132, -77, -42, 134, -103, -51,
  134, -98, 41, 142, -78, 32, 142, -65, 16, 143, -64, -21, 145, -98, -53, 146, -105, -50, 153, -106, 40, 153, -98, 43, 160, -76, -36,
  160, -77, 29, 163, -96, -52, 166, -121, 16, 168, -121, -42, 169, -73, 17, 174, -103, 40, 175, -71, 0, 177, -96, 40, 180, -79, -31,
  181, -96, -48, 182, -102, -47, 186, -105, 35, 187, -75, -11, 188, -121, -13, 193, -96, 35, 194, -91, -41, 194, -83, -27, 195, -83, 17,
  195, -101, -42, 199, -96, -39, 202, -84, 4, 203, -91, 24, 205, -101, 23, 207, -91, 17, 207, -97, -26, 208, -91, -17, 212, -95, 3,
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
