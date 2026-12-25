// Ce que la machine peut calculer (25/12/2026, Bola : « sur les téléphones où on n'a pas vraiment une grosse puissance de calcul, qu'on puisse
// quand même faire tourner le jeu correctement »)
// Un seul réglage, posé par la boucle du match (match.js) d'après le temps que le processeur passe sur chaque image, lu par ce qui coûte au
// processeur et aux sommets : les animations, le tissu, la foule, les ombres du corps sur lui-même.
//   0 : tout ; seulement ce qui ne se voit pas est épargné
//   1 : le processeur peine : ce qui est loin ou hors du jeu se met à jour une image sur deux
//   2 : la machine est très lente : ce qui est au loin ne garde que l'essentiel
export const frugal = { niveau: 0 };
