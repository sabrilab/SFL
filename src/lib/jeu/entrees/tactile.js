// Les commandes tactiles en paysage (14/12, demande de Sabri : « les commandes, la manière dont le gameplay est fait »
// d'un jeu de foot de téléphone) : un stick à gauche sous le pouce gauche, des boutons ronds à droite sous le pouce
// droit, qui changent selon qu'on a la balle ou non. C'est une convention de genre : rien d'autre n'est repris d'un
// autre jeu, ni nom, ni visuel, ni menu.
//
// Comme le clavier (entrees/clavier.js), ce n'est qu'une manette faite de touches : la page (src/app/jouer/tactile.tsx)
// écrit un état de manette rangé dans l'ordre standard (entrees/commande.js), que lit la même commande que les vraies
// manettes. Chaque bouton est donc exactement la touche de manette de la table entrees/touches.js :
//
//   balle au pied   Passe = ✕ (tenu : dosée ; glissé vers le haut : lobée, □)
//                   Centre = □ (la passe en l'air : au-dessus d'un défenseur, ou devant le but depuis un côté)
//                   Tir = ○ (tenu : la jauge ; glissé vers le haut : piqué, L1 + ○ ; de côté : enroulée, R1 + ○)
//                   Profondeur = △ (glissé vers le haut : lobée, L1 + △)
//                   Sprint = R2 tenu ; touché : un dribble, tiré au hasard parmi ceux qui vont avec le moment (R3) ;
//                   glissé d'un coup vers le haut, la droite, le bas ou la gauche : celui de cette direction (23/12 : prises.js ;
//                   avant, un dribble au hasard « de ce côté », et rien ne disait comment faire un sombrero)
//   sans la balle   Changer = L1 ; 2e défenseur = R1 tenu (un coéquipier presse) ; Glisser = □ (tacle glissé)
//                   Sprint et tacle = R2 + ✕ tenus (il sprinte et presse le porteur) ; touché : ○ (il récupère du
//                   pied, ou prend la balle libre)
//                   Gardien = R3 (23/12 : seulement quand l'autre équipe approche)
//   son gardien     Plonger = ✕ (touché : du côté du stick ; glissé vers le haut ou le bas : de ce côté) ; Sortir = △ tenu ;
//                   Rendre = L1 ; la balle dans ses mains, les boutons de l'attaque
//
// La page ne tient que des drapeaux (tenu, coup) ; etatTactile les change en boutons à chaque image, avec l'heure : un
// « coup » (un toucher) tient sa touche COUP secondes, le temps que la commande le voie. Un dribble est un numéro : la
// commande en lance un quand il change.

export const COUP = 0.09;        // s : la durée d'un appui fabriqué (un toucher bref)

/** L'état que partage la page et le match. */
export function creerTactile() {
  return {
    actif: false,              // la page a monté les commandes tactiles (téléphone en paysage)
    utilise: false, vu: -1e9,  // un vrai geste de jeu, et son heure (ms)
    stick: { x: 0, y: 0 },     // le stick gauche, écran : x vers la droite, y vers le bas, de −1 à 1
    tenus: new Float64Array(17),   // les boutons tenus par un doigt (0 ou 1)
    lus: new Float64Array(17),     // (24/12) ceux que le jeu a déjà vus tenus depuis que le doigt s'est posé
    coups: new Float64Array(17),   // l'heure (s) jusqu'à laquelle un bouton est tenu par un coup ; −1 : aucun
    dribble: { x: 0, y: 0, nom: null, n: 0 }, // le dernier demandé : la course du doigt (écran ; 0, 0 : touché), son nom (null : le jeu choisit), son numéro
    vise: { x: 0, y: 0, on: false },       // (15/12) la visée du tir : le doigt glissé depuis le bouton Tir (écran, y vers le bas, de −1 à 1)
    b: new Float64Array(17), ax: new Float64Array(4),
  };
}

const maintenant = () => (typeof performance !== 'undefined' ? performance.now() : 0);

/**
 * La page : un doigt tient le bouton k (ou le lâche). (24/12, trouvé en jouant un coup franc avec de vrais doigts) Un toucher plus court que l'attente
 * d'un glissé (60 ms), ou posé et levé entre deux images, était relâché avant que le jeu le voie : la passe ne partait pas. Il devient un coup.
 */
export function tenir(T, k, v) {
  if (v) { if (!T.tenus[k]) T.lus[k] = 0; T.utilise = true; T.vu = maintenant(); } else if (T.tenus[k] && !T.lus[k]) T.coups[k] = -2;
  T.tenus[k] = v ? 1 : 0;
}
/** La page : un appui bref fabriqué sur les boutons ks (un toucher, un glissé). */
export function frapperBoutons(T, ks) { for (const k of ks) T.coups[k] = -2; T.utilise = true; T.vu = maintenant(); }
/**
 * La page : un dribble, que le jeu choisit, ou celui de la direction (x, y) où le doigt a glissé (son nom : prises.js).
 * @param {string | null} [nom]
 */
export function dribbler(T, x = 0, y = 0, nom = null) { const l = Math.hypot(x, y) || 1, D = T.dribble; D.x = x / l; D.y = y / l; D.nom = nom; D.n++; T.utilise = true; T.vu = maintenant(); }
/** (15/12) La page : le doigt glissé depuis le bouton Tir tenu (écran : x vers la droite, y vers le bas, de −1 à 1) ; on = false : plus de visée. */
export function viserTir(T, x, y, on) { T.vise.x = on ? x : 0; T.vise.y = on ? y : 0; T.vise.on = !!on; }
/** La page : le stick gauche. */
export function pousser(T, x, y) { T.stick.x = x; T.stick.y = y; if (Math.hypot(x, y) > 0.3) { T.utilise = true; T.vu = maintenant(); } }
/** Tout lâcher (la pause, la fin, l'écran qui tourne). */
export function relacher(T) { T.tenus.fill(0); T.lus.fill(0); T.coups.fill(-1); T.stick.x = 0; T.stick.y = 0; T.vise.on = false; T.vise.x = 0; T.vise.y = 0; }

/** L'état de manette à l'heure t (s) : b et ax, lus par lireManette. */
export function etatTactile(T, t) {
  const { b, ax, tenus, lus, coups } = T;
  for (let k = 0; k < 17; k++) {
    if (tenus[k]) lus[k] = 1;
    if (coups[k] === -2) coups[k] = t + COUP;
    b[k] = tenus[k] || (coups[k] >= 0 && t <= coups[k]) ? 1 : 0;
    if (coups[k] >= 0 && t > coups[k]) coups[k] = -1;
  }
  const L = Math.hypot(T.stick.x, T.stick.y);
  ax[0] = L > 1 ? T.stick.x / L : T.stick.x; ax[1] = L > 1 ? T.stick.y / L : T.stick.y;
  ax[2] = 0; ax[3] = 0;
  return T;
}
