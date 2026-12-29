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
  -48, -107, 1, -47, -68, 17, -46, -62, 6, -45, -107, 29, -45, -45, 12, -43, -61, 24, -41, -120, 2, -36, -120, 28, -35, -77, 35,
  -29, -80, -15, -29, -110, -14, -26, -78, 40, -25, -108, 41, -15, -108, 45, -12, -109, -22, -11, -121, -12, -4, -120, -16, -3, -106, -24,
  -1, -120, 40, 0, -121, -11, 1, -76, 47, 6, -107, 48, 6, -121, 38, 7, -121, 33, 13, -67, -31, 16, -31, -40, 17, -107, -22,
  31, -72, -32, 33, -22, -39, 37, -65, 44, 45, -54, -37, 64, -83, 47, 82, -37, 27, 84, -110, -29, 84, -67, -35, 88, -109, 52,
  94, -82, 52, 95, -36, -25, 96, -53, -33, 97, -121, -20, 99, -73, 49, 103, -32, 5, 104, -121, 43, 108, -110, 55, 108, -103, 56,
  110, -121, 44, 110, -110, -37, 113, -82, 53, 118, -73, 47, 118, -108, 53, 119, -103, -40, 122, -39, -10, 125, -71, -38, 128, -110, -41,
  131, -82, 46, 132, -121, -33, 137, -108, 46, 146, -120, 32, 150, -74, 33, 151, -83, -41, 154, -66, -36, 163, -108, 33, 164, -100, 34,
  164, -104, -43, 165, -80, 29, 166, -61, 10, 167, -62, -31, 167, -118, -24, 169, -81, -41, 173, -60, -5, 174, -118, 13, 180, -70, -34,
  183, -102, -40, 184, -105, 17, 184, -62, -21, 184, -69, 5, 185, -76, 12, 185, -94, 18, 186, -76, -36, 191, -103, -36, 191, -102, 11,
  191, -65, -22, 193, -73, -30, 196, -92, 4, 197, -72, -13, 197, -72, -22, 198, -103, -4, 199, -91, -29, 201, -102, -21, 202, -91, -21,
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
