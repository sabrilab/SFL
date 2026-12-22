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
//                   Sprint = R2 tenu ; glissé : le geste technique de ce côté (le stick droit, un coup sec) ;
//                   touché deux fois vite : la roulette
//   sans la balle   Changer = L1 ; 2e défenseur = R1 tenu (un coéquipier presse) ; Glisser = □ (tacle glissé)
//                   Sprint et tacle = R2 + ✕ tenus (il sprinte et presse le porteur) ; touché : ○ (il récupère du
//                   pied, ou prend la balle libre)
//
// La page ne tient que des drapeaux (tenu, coup) ; etatTactile les change en boutons à chaque image, avec l'heure : un
// « coup » (un toucher, un glissé) tient sa touche COUP secondes, le temps que la commande le voie.

export const COUP = 0.09;        // s : la durée d'un appui fabriqué (un toucher bref, un geste)
export const GESTE = 0.14;       // s : la durée d'un coup sec du stick droit
export const ROULETTE = 0.3;     // s : le demi-cercle du stick droit

/** L'état que partage la page et le match. */
export function creerTactile() {
  return {
    actif: false,              // la page a monté les commandes tactiles (téléphone en paysage)
    utilise: false, vu: -1e9,  // un vrai geste de jeu, et son heure (ms)
    stick: { x: 0, y: 0 },     // le stick gauche, écran : x vers la droite, y vers le bas, de −1 à 1
    tenus: new Float64Array(17),   // les boutons tenus par un doigt (0 ou 1)
    coups: new Float64Array(17),   // l'heure (s) jusqu'à laquelle un bouton est tenu par un coup ; −1 : aucun
    geste: { x: 0, y: 0, fin: -1 },        // un coup sec du stick droit (écran), jusqu'à fin (s)
    roulette: { debut: -1, sens: 1 },      // un demi-cercle du stick droit, commencé à debut (s)
    vise: { x: 0, y: 0, on: false },       // (15/12) la visée du tir : le doigt glissé depuis le bouton Tir (écran, y vers le bas, de −1 à 1)
    b: new Float64Array(17), ax: new Float64Array(4),
  };
}

const maintenant = () => (typeof performance !== 'undefined' ? performance.now() : 0);

/** La page : un doigt tient le bouton k (ou le lâche). */
export function tenir(T, k, v) { T.tenus[k] = v ? 1 : 0; if (v) { T.utilise = true; T.vu = maintenant(); } }
/** La page : un appui bref fabriqué sur les boutons ks (un toucher, un glissé). */
export function frapperBoutons(T, ks) { for (const k of ks) T.coups[k] = -2; T.utilise = true; T.vu = maintenant(); }
/** La page : un coup sec du stick droit vers (x, y) de l'écran. */
export function gesteVers(T, x, y) { const l = Math.hypot(x, y) || 1; T.geste.x = x / l; T.geste.y = y / l; T.geste.fin = -2; T.utilise = true; T.vu = maintenant(); }
/** La page : la roulette (un demi-cercle du stick droit). */
export function roulette(T) { T.roulette.debut = -2; T.roulette.sens = -T.roulette.sens; T.utilise = true; T.vu = maintenant(); }
/** (15/12) La page : le doigt glissé depuis le bouton Tir tenu (écran : x vers la droite, y vers le bas, de −1 à 1) ; on = false : plus de visée. */
export function viserTir(T, x, y, on) { T.vise.x = on ? x : 0; T.vise.y = on ? y : 0; T.vise.on = !!on; }
/** La page : le stick gauche. */
export function pousser(T, x, y) { T.stick.x = x; T.stick.y = y; if (Math.hypot(x, y) > 0.3) { T.utilise = true; T.vu = maintenant(); } }
/** Tout lâcher (la pause, la fin, l'écran qui tourne). */
export function relacher(T) { T.tenus.fill(0); T.coups.fill(-1); T.stick.x = 0; T.stick.y = 0; T.geste.fin = -1; T.roulette.debut = -1; T.vise.on = false; T.vise.x = 0; T.vise.y = 0; }

/**
 * L'état de manette à l'heure t (s) : b et ax, lus par lireManette. cap : celui du joueur tenu, versEcran(gx, gz) : le
 * repère du jeu vers l'écran (la roulette se dessine autour du joueur, de derrière lui vers devant).
 */
export function etatTactile(T, t, cap = null, versEcran = null) {
  const { b, ax, tenus, coups } = T;
  for (let k = 0; k < 17; k++) {
    if (coups[k] === -2) coups[k] = t + COUP;
    b[k] = tenus[k] || (coups[k] >= 0 && t <= coups[k]) ? 1 : 0;
    if (coups[k] >= 0 && t > coups[k]) coups[k] = -1;
  }
  const L = Math.hypot(T.stick.x, T.stick.y);
  ax[0] = L > 1 ? T.stick.x / L : T.stick.x; ax[1] = L > 1 ? T.stick.y / L : T.stick.y;
  ax[2] = 0; ax[3] = 0;
  const G = T.geste, R = T.roulette;
  if (G.fin === -2) G.fin = t + GESTE;
  if (R.debut === -2) R.debut = t;
  if (R.debut >= 0 && t - R.debut <= ROULETTE && cap != null && versEcran) {
    // de derrière le joueur à devant lui, par un côté
    const u = (t - R.debut) / ROULETTE, a = Math.PI * (1 - u);
    const av = Math.cos(a), ga = R.sens * Math.sin(a);
    const gx = av * Math.sin(cap) + ga * Math.cos(cap), gz = av * Math.cos(cap) - ga * Math.sin(cap);
    const e = versEcran(gx, gz);
    ax[2] = e.sx; ax[3] = -e.sy;
  } else {
    if (R.debut >= 0) R.debut = -1;
    if (G.fin >= 0 && t <= G.fin) { ax[2] = G.x; ax[3] = G.y; } else if (G.fin >= 0) G.fin = -1;
  }
  return T;
}
