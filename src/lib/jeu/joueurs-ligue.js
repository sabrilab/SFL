// Les joueurs de la ligue dans Bola 27 (22/12/2026, Bola, vocal : « mettre les vrais noms de joueurs qu'on a dans l'appli,
// c'est stylé […] avec leur caractère là »). Une ligne est la carte d'un vrai joueur : le nom qu'il affiche dans l'app, son
// poste d'inscription, et ses six stats après la mise à jour officielle de la J8 (l'app les met à jour après J4, J8, J12…).
//
// Le jeu est public : seuls y sont ceux qui ont coché « Bola peut montrer ma carte hors de l'app » (consentements.hors_app).
// Jamais de nom de famille, jamais de statistique de match, personne ajouté à la main. La table se refait avec
// tools/bola27/joueurs-ligue.mts (la requête et la recette y sont) ; prochaine fois après la J12.
//
// tirerEquipes : les deux équipes d'un match, sept de chaque côté dont deux au banc, à la graine. Tous ceux qui ont leur vraie tête en sont (tetes-joueurs.js) ; les deux équipes se
// valent ; chacun joue là où sa carte est la meilleure, le gardien est un défenseur de métier. Les stats se sentent sur le
// terrain : sim/caractere.js.
import { creerFlux } from './sim/hasard.js';
import { CLES, crans } from './sim/caractere.js';

// [nom affiché, poste, VIT, TIR, PAS, DRI, DEF, PHY, clé de sa tête (tetes-joueurs.js) si elle existe]
const TABLE = [
  ['Anas', 'MDC', 88, 87, 87, 84, 86, 87],
  ['Jouneiid', 'MC', 85, 87, 93, 85, 85, 84, 'Jouneid'],
  ['Coucoupop’s', 'MC', 83, 88, 90, 82, 89, 86, 'Zakary'],
  ['Ilyes', 'MC/AT', 84, 92, 90, 85, 83, 80, 'Ilyes'],
  ['Adel', 'MC', 85, 88, 86, 87, 80, 79],
  ['Isma', 'DC', 84, 85, 86, 85, 85, 84],
  ['Sidali', 'MC/AG', 83, 86, 89, 83, 84, 80, 'Sidali'],
  ['Abdel', 'MC', 83, 88, 88, 82, 83, 78],
  ['Kamil', 'MC', 84, 85, 82, 80, 85, 87],
  ['Souley', 'AT', 81, 88, 84, 83, 80, 83],
  ['Selim L', 'MC', 77, 89, 90, 85, 76, 77],
  ['Sosso', 'DC', 81, 80, 82, 85, 87, 82],
  ['Yacine', 'MC/AT', 81, 84, 86, 81, 82, 81],
  ['Yamin', 'MC/MDC', 81, 83, 84, 80, 86, 82],
  ['Zakaria', 'MC', 82, 86, 85, 80, 80, 81],
  ['Gaïl', 'MDC', 84, 82, 81, 79, 82, 83],
  ['Ibrahim', 'DC', 78, 81, 86, 79, 85, 80],
  ['Joad', 'MC', 78, 83, 86, 80, 82, 80],
  ['Kylian', 'MC', 83, 84, 85, 82, 81, 77],
  ['Massi', 'MDC', 83, 82, 84, 83, 77, 79],
  ['Ryad', 'MC', 81, 86, 83, 79, 79, 80],
  ['Yassir', 'MDC', 81, 82, 83, 81, 81, 80],
  ['Youss’', 'MC', 82, 83, 85, 82, 78, 80],
  ['Ahmed', 'MC', 79, 82, 84, 79, 82, 80],
  ['Billal', 'MC', 80, 84, 80, 80, 81, 79],
  ['Kaiss', 'DD', 80, 82, 80, 79, 83, 78],
  ['Mehdi', 'MDC', 81, 79, 80, 78, 80, 87],
  ['Adrien', 'DD', 80, 73, 79, 74, 81, 89],
  ['Gyro', 'DG', 78, 81, 79, 78, 80, 79],
  ['Moustapha', 'DG', 80, 80, 79, 75, 82, 80],
  ['Anis B', 'MC', 79, 84, 80, 83, 77, 72],
  ['Adil', 'MDC', 79, 79, 75, 74, 79, 86],
  ['Ayman', 'DD', 76, 77, 79, 77, 82, 81],
  ['Nessim', 'MC', 78, 78, 80, 80, 80, 78],
  ['Azzedine', 'DG', 75, 76, 76, 77, 81, 78],
  ['Amin', 'MDC', 77, 76, 79, 73, 77, 75],
  ['Moh', 'MC', 77, 79, 77, 75, 75, 76],
  ['Yanis C', 'MC', 77, 77, 78, 75, 75, 75],
  ['Zakaria M', 'MC', 75, 75, 75, 76, 76, 75],
  ['Afid', 'DD', 77, 73, 76, 73, 77, 71],
  ['Aïssa', 'MC', 75, 75, 75, 75, 75, 75],
  ['Brahim', 'MC', 75, 75, 75, 75, 75, 75],
  ['Jawad', 'MC', 75, 75, 75, 75, 75, 75],
];

/** La note d'une carte, comme dans l'app (sfl/engine.ts, ovr) : la moyenne des six, arrondie au-dessus. */
export const noteDe = (s) => Math.ceil(CLES.reduce((a, c) => a + s[c], 0) / 6);
/** Tous : { nom, poste, stats, note, tete }. */
export const JOUEURS = TABLE.map(([nom, poste, VIT, TIR, PAS, DRI, DEF, PHY, tete = null]) => {
  const stats = { VIT, TIR, PAS, DRI, DEF, PHY };
  return { nom, poste, stats, note: noteDe(stats), tete };
});
/** Pas de photo du studio, donc pas de visage à lui : il n'est pas tiré au sort (on ne lui en invente pas un). */
const SANS_VISAGE = ['Sosso'];
const sansAccent = (s) => s.normalize('NFD').replace(/[^a-z0-9]/gi, '').toLowerCase();
/** Un joueur par son nom affiché ou la clé de sa tête, sans regarder les accents ni les majuscules ; null s'il n'y est pas. */
export function joueurDeLaLigue(nom) {
  const n = nom ? sansAccent(nom) : '';
  return (n && JOUEURS.find((j) => sansAccent(j.nom) === n || (j.tete && sansAccent(j.tete) === n))) || null;
}

/** Les cinq places d'une équipe, dans l'ordre du moteur (sim/constantes.js, ROLES), et leurs numéros ; puis le banc. */
export const PLACES = ['G', 'D', 'L', 'R', 'A'];
export const NUMEROS_PLACE = [1, 4, 7, 10, 9, 8, 11];
const DEFENSIFS = /^(DC|DD|DG|MDC)/;
// ce que demande chaque place, en crans (VIT, TIR, PAS, DRI, DEF, PHY)
const DEMANDE = {
  G: [0, -0.35, 0, -0.25, 0.55, 0.5], D: [0.2, 0, 0.15, 0, 0.6, 0.35],
  L: [0.45, 0.1, 0.3, 0.4, 0, 0], R: [0.45, 0.1, 0.3, 0.4, 0, 0], A: [0.25, 0.65, 0, 0.35, -0.1, 0.05],
};
const DU_POSTE = { G: /^(DC|DD|DG|MDC)/, D: /^(DC|MDC|DD|DG)/, L: /^(MC|DG|AG)|AG/, R: /^(MC|DD|AD)|AD/, A: /AT/ };
/** Ce que vaut un joueur à une place (plus grand : mieux). */
export function valeurA(j, place) {
  const c = crans(j.stats);
  // (celui qui a sa vraie tête reste sur le terrain de jeu : le gardien, on le voit de dos et de loin)
  return DEMANDE[place].reduce((a, k, i) => a + k * c[i], 0) + (DU_POSTE[place].test(j.poste) ? 0.8 : 0) - (place === 'G' && j.tete ? 3 : 0) - (place === 'G' && !DEFENSIFS.test(j.poste) ? 2 : 0);
}

// le meilleur cinq parmi sept : les 2520 façons de remplir cinq places ; le banc prend les deux qui restent
function placer(sept) {
  let mieux = -Infinity, choix = null;
  const v = sept.map((j) => PLACES.map((p) => valeurA(j, p) + (j.note - 80) * 0.12 + (j.tete ? 1.2 : 0)));
  const essai = [];
  const remplir = (k, total, pris) => {
    if (k === 5) { if (total > mieux) { mieux = total; choix = [...essai]; } return; }
    for (let i = 0; i < sept.length; i++) if (!(pris & (1 << i))) { essai[k] = i; remplir(k + 1, total + v[i][k], pris | (1 << i)); }
  };
  remplir(0, 0, 0);
  return [...choix.map((i) => sept[i]), ...sept.filter((_, i) => !choix.includes(i))];
}

/**
 * Les deux équipes d'un match : [[7 joueurs], [7 joueurs]], dans l'ordre des places G D L R A puis le banc. sans : les noms
 * déjà pris (la carte du joueur connecté, qui a sa place à lui) ; combien : 7 par équipe.
 */
export function tirerEquipes(graine, { sans = [] } = {}) {
  const r = creerFlux(graine, 'equipes'), exclus = new Set([...SANS_VISAGE, ...sans.filter(Boolean).map((n) => joueurDeLaLigue(n)?.nom)]);
  const reste = JOUEURS.filter((j) => !exclus.has(j.nom)), pris = reste.filter((j) => j.tete);
  const tirer = (liste) => { const j = r.choix(liste.filter((x) => !pris.includes(x))); if (j) pris.push(j); };
  while (pris.filter((j) => DEFENSIFS.test(j.poste)).length < 5) tirer(reste.filter((j) => DEFENSIFS.test(j.poste)));
  while (pris.length < 14) tirer(reste);
  // le serpentin : du plus fort au plus faible, un de chaque côté puis l'inverse ; à note égale, au hasard
  const hasard = new Map(pris.map((j) => [j, r.u()]));
  pris.sort((a, b) => b.note - a.note || hasard.get(a) - hasard.get(b));
  const eq = [[], []], d = r.u() < 0.5 ? 0 : 1;
  pris.forEach((j, i) => eq[(d + ((i + 1) >> 1)) % 2].push(j));
  // un gardien de métier de chaque côté : au besoin, on échange avec la même note, ou la plus proche
  for (const e of [0, 1]) if (!eq[e].some((j) => DEFENSIFS.test(j.poste))) {
    const g = eq[1 - e].filter((j) => DEFENSIFS.test(j.poste)).at(-1), c = eq[e].reduce((a, b) => (Math.abs(b.note - g.note) < Math.abs(a.note - g.note) ? b : a));
    eq[e][eq[e].indexOf(c)] = g; eq[1 - e][eq[1 - e].indexOf(g)] = c;
  }
  return eq.map(placer);
}
