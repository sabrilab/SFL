// Une rangée de joueurs en perspective (Bola, 22/12/2026, sur les affiches de
// match : « de belles diagonales, avec un point de fuite […] les premiers sont
// les plus grands, mais derrière la proportion doit être gérée peu importe
// l'image ; quelqu'un n'a pas une plus grosse tête qu'un autre »).
//
// Deux conditions, donc deux étages :
// 1. la photo : chaque buste est recalé sur son VISAGE (les yeux au même
//    point, la même taille de visage), quel que soit le cadrage d'origine ;
// 2. la rangée : le premier est posé, les suivants glissent sur la droite qui
//    va de ses yeux au point de fuite, et rapetissent dans la même proportion.
//    D'un rang au suivant tout est multiplié par la même raison : les yeux,
//    les crânes, les mentons et les épaules s'alignent sur des droites qui se
//    coupent toutes au point de fuite, et chaque tête dépasse d'autant.
//
// Unités libres (la pièce les lit en cqw, 1 = 1 % de sa largeur).

export interface Place {
  /** Le milieu des yeux. */
  x: number;
  y: number;
  /** La taille du visage. */
  f: number;
}

/** La pente du logo : 21,8°, soit 2 pour 5. */
export const PENTE = 0.4;

/**
 * Les places d'une rangée de `n` joueurs. `pas` est l'écart entre les deux
 * premiers, en largeurs de visage ; `raison`, ce que garde chaque rang du
 * précédent ; `sens`, le côté où la rangée s'enfonce (1 à droite, -1 à gauche).
 * À plus de cinq, le point de fuite se rapproche : le dernier reste où serait
 * le cinquième, personne ne sort de la pièce.
 */
export function rangee(n: number, premier: Place, { sens, pas, raison, pente = PENTE }: { sens: 1 | -1; pas: number; raison: number; pente?: number }): Place[] {
  // Le point de fuite : là où finirait une rangée sans fin.
  const serre = n > 5 ? (1 - raison ** 4) / (1 - raison ** (n - 1)) : 1;
  const loin = (pas * serre * premier.f) / (1 - raison);
  const fuite = { x: premier.x + sens * loin, y: premier.y + pente * loin };
  return Array.from({ length: n }, (_, i) => {
    const e = raison ** i;
    return { x: fuite.x + (premier.x - fuite.x) * e, y: fuite.y + (premier.y - fuite.y) * e, f: premier.f * e };
  });
}
