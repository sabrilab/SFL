// Le caractère des joueurs (22/12/2026, Bola, vocal : « mettre les vrais noms de joueurs avec leur caractère »). Avant, les
// six stats des cartes du match ne changeaient rien : les dix jouaient pareil. Ici, une carte devient une façon de jouer,
// pour tous ceux que le joueur ou l'IA tient. Pur : ni three, ni DOM ; lu par le monde (creerMonde, un caractère par
// joueur : j.k), le corps, les gestes, les contacts, les dribbles, le gardien et l'IA.
//
// L'échelle : la carte moyenne de la ligue (MOYENNE) joue exactement comme avant ; 6 points de plus ou de moins dans une
// stat font un cran, un cran et demi au plus. Un cran se sent sans tricher : 0,4 m/s de pointe, un tiers d'écart de
// moins sur une frappe ou une passe, 5 cm de plus dans le dernier pas d'un tacle, 9 kg dans une épaule.
//
//   VIT  la pointe (± 5,5 % par cran) et le démarrage (± 9 %)
//   TIR  la force (± 5 %) et la dispersion (∓ 30 %) des frappes ; ses partenaires de l'IA le cherchent devant le but
//   PAS  la dispersion des passes (∓ 32 %), un peu le contrôle
//   DRI  le contrôle, la vitesse balle au pied, et le temps qu'un défenseur met à se remettre d'un dribble
//   DEF  le tacle (il suit la balle des yeux plus tard et son dernier pas va plus loin), l'interception, se laisser moins
//        prendre aux dribbles
//   PHY  le poids dans les duels, tenir debout, le souffle qui dure
//   Pour un gardien, DEF et PHY font le temps de réaction.
//
// Le caractère, c'est aussi ce qu'il AIME faire (aime) : ses stats comparées à SA moyenne, pas à celle des autres. Un
// joueur modeste qui frappe mieux qu'il ne passe tente sa chance ; l'IA s'en sert dans ses choix (sim/ia.js). Il tient en un
// mot sur l'écran des compositions (temperament).
//
// Sans caractère (NEUTRE : le banc, une scène, un match sans fiches), tout vaut 1 ou 0 et la simulation donne la même
// empreinte qu'avant ce fichier : tools/jeu-banc-caractere.ts le vérifie.
export const CLES = ['VIT', 'TIR', 'PAS', 'DRI', 'DEF', 'PHY'];
/** La carte moyenne de la ligue (cartes officielles après la J8, 22/12). */
export const MOYENNE = { VIT: 81, TIR: 83, PAS: 83, DRI: 80, DEF: 81, PHY: 80 };
const CRAN = 6, MAX = 1.5;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

export const NEUTRE = Object.freeze({
  vite: 1, vif: 1, vBalle: 1, frappe: 1, visee: 1, passe: 1, controle: 0, ruse: 1, lecture: 1, suit: 1, portee: 0, coupe: 0, finit: 1, masse: 1, appui: 1, souffle: 1, reflexe: 1,
  aime: Object.freeze({ tirer: 1, passer: 0, lancer: 0, dribbler: 0, attendre: 1, conduire: 0, appeler: 1, garder: 1, tacler: 1, place: Object.freeze({ fixo: 0, aileBalle: 0, aileFaible: 0, pivot: 0 }) }),
});

/** Les écarts d'une carte à la moyenne de la ligue, en crans ([VIT, TIR, PAS, DRI, DEF, PHY], ± 1,5 au plus). */
export function crans(stats) {
  return CLES.map((c) => borne(((Number.isFinite(stats?.[c]) ? stats[c] : MOYENNE[c]) - MOYENNE[c]) / CRAN, -MAX, MAX));
}

/** Ce que la carte change en jeu. stats : { VIT, TIR, PAS, DRI, DEF, PHY } ; null : NEUTRE. */
export function caractere(stats) {
  if (!stats) return NEUTRE;
  const [vit, tir, pas, dri, def, phy] = crans(stats), moy = (vit + tir + pas + dri + def + phy) / 6;
  // (ce qu'il aime : ce que sa carte a de plus que sa propre moyenne, en crans)
  const V = vit - moy, T = tir - moy, P = pas - moy, D = dri - moy, F = def - moy, H = phy - moy;
  return {
    vite: 1 + 0.055 * vit, vif: 1 + 0.09 * vit, vBalle: 1 + 0.02 * dri,
    frappe: 1 + 0.05 * tir, visee: 1 - 0.3 * tir, finit: 1 + 0.3 * tir,
    passe: 1 - 0.32 * pas, controle: 0.07 * dri + 0.03 * pas,
    ruse: 1 + 0.25 * dri, lecture: 1 - 0.22 * def, suit: 1 - 0.3 * def, portee: 0.05 * def, coupe: 0.06 * def,
    masse: 1 + 0.12 * phy, appui: 1 - 0.18 * phy, souffle: 1 + 0.3 * phy, reflexe: 1 + 0.06 * (def + phy),
    aime: {
      // le seuil où il tente sa chance (×) ; ce que valent pour lui une passe, un ballon lancé, un dribble, la conduite (+) ; son
      // attente entre deux dribbles (×), ses appels (×), le temps qu'il garde la balle dos au jeu (×), ses tacles (×)
      tirer: borne(1 - 0.4 * T, 0.6, 1.5), passer: 0.12 * P, lancer: 0.15 * P, dribbler: 0.25 * D, attendre: borne(1 - 0.5 * D, 0.5, 1.6),
      // où il se tient quand l'équipe attaque (en mètres de détour, tactique.js) : le buteur devant, le défenseur derrière
      place: { fixo: 2.2 * Math.max(0, T - F), pivot: 2.2 * Math.max(0, F - T), aileBalle: 0.8 * Math.abs(T - F), aileFaible: 0.8 * Math.abs(T - F) },
      conduire: 0.14 * (V + D), appeler: borne(1 + 0.8 * V + 0.5 * T, 0.4, 2), garder: borne(1 + 0.4 * H, 0.6, 1.5), tacler: borne(1 + 0.5 * F, 0.6, 1.6),
    },
  };
}

/** Le tempérament en un mot, pour la feuille de match : ce que la carte a de plus que les autres, un peu aidé par le poste. */
export function temperament(stats, poste = '', gardien = false) {
  if (gardien) return 'Gardien';
  const c = crans(stats), moy = c.reduce((a, b) => a + b, 0) / 6;
  const P = poste.split('/')[0];
  const plus = { VIT: P === 'DD' || P === 'DG' || P === 'AG' || P === 'AD' ? 0.12 : 0, TIR: P === 'AT' ? 0.3 : 0, PAS: P === 'MC' ? 0.05 : 0, DRI: 0, DEF: P === 'DC' ? 0.3 : P === 'MDC' || P === 'DD' || P === 'DG' ? 0.1 : 0, PHY: P === 'MDC' ? 0.05 : 0 };
  let k = -1, v = 0.24;
  CLES.forEach((cle, i) => { const x = c[i] - moy + plus[cle]; if (x > v) { v = x; k = i; } });
  return k < 0 ? (moy > -0.25 ? 'Complet' : 'Équipier') : ['Fusée', 'Buteur', 'Passeur', 'Dribbleur', 'Mur', 'Costaud'][k];
}
