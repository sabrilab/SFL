// L'écran et le terrain (24/12) : où va le joueur quand le stick va vers le haut de l'écran, selon où regarde la caméra.
//
// En jeu, la caméra est dans la tribune et regarde toujours du même côté. Au coup franc devant un mur, elle passe derrière le tireur
// (rendu/camera.js, COUP_FRANC_TELE) : le haut de l'écran devient le but, la gauche et la droite ses deux poteaux. Quand elle revient en
// tribune, par une coupe, celui qui courait vers le but, stick vers le haut, serait parti vers la touche : tant qu'il tient son stick dans la même
// direction, il garde le sens qu'il avait (garderSens).
//
// f : où regarde la caméra, à plat { x, z } (unitaire, repère du jeu). Pur : ni three, ni DOM.

/** L'écran (sx vers la droite, sy vers le haut) → le terrain { x, z }. */
export const versTerrain = (f, sx, sy) => ({ x: sy * f.x - sx * f.z, z: sy * f.z + sx * f.x });
/** Le terrain → l'écran { sx, sy }. */
export const versEcran = (f, gx, gz) => ({ sx: gz * f.x - gx * f.z, sy: gx * f.x + gz * f.z });

/** tourne : au-delà de cet angle (son cosinus), il a changé d'avis ; lache : sans le lire pendant tant (s), il l'a lâché ; max : au plus tant (s). */
export const SENS = { tourne: 0.77, lache: 0.12, max: 1.6 };
/**
 * Le regard f à employer pour ce stick (sx, sy), tenu ou non. S : l'objet de la commande (sa mémoire, S.sens) ; tient : la caméra vient de revenir en
 * tribune, il garde son sens ; au coup franc, non : l'écran montre où il vise. t : s.
 */
export function garderSens(S, f, tient, sx, sy, t) {
  const l = Math.hypot(sx, sy) || 1, x = sx / l, y = sy / l, G = (S.sens ??= { f, x, y, t, de: t });
  if (G.f === f) { G.x = x; G.y = y; G.t = t; return f; }
  // (la caméra a changé de côté pendant qu'il le tenait)
  const suite = tient && t - G.t < SENS.lache && G.x * x + G.y * y > SENS.tourne;
  if (suite && !G.garde) { G.garde = true; G.de = t; }
  if (suite && t - G.de < SENS.max) { G.t = t; return G.f; }
  G.f = f; G.x = x; G.y = y; G.t = t; G.garde = false;
  return f;
}
