// La balle gardée trop longtemps (23/12, Bola : « mettre aussi un truc où quand la personne elle garde trop longtemps la balle avec le
// même joueur, rendre plus facile à l'équipe adverse de récupérer la balle […] pour fluidifier le jeu, pour forcer le jeu à bouger, sinon
// ça peut devenir toxique vite »). Mesuré avant : un joueur qui ne fait que fuir gardait la balle vingt-cinq secondes trois fois sur quatre.
//
// L'usure (m.usure) compte le temps que le même joueur a la balle au pied. Rien pendant les trois premières secondes et demie (un joueur de
// l'IA la garde moins de trois secondes, 99 fois sur 100) ; puis elle monte, et à sept secondes et demie elle est entière (j.usure, de 0 à 1) :
//
//   · il s'essouffle : il court moins vite avec elle (corps.js) ;
//   · en face, on ne l'attend plus : le presseur vient sur lui et le serre (defense.js), puis un second (ia.js), et ils tentent plus souvent
//     de la prendre ; leurs tacles portent plus loin (tacles.js), celui qu'une main dirige aussi la reprend de plus loin (monde.js) ;
//   · on le lit : ses dribbles trompent moins (dribbles.js).
//
// La même règle pour les deux équipes, qu'une main ou l'IA les dirige. Une passe, un une-deux, un adversaire qui la touche : tout repart
// de zéro. Rien pour un gardien, ni pour celui qui est seul dans son équipe (le un contre un de la rue : il n'a personne à qui la donner).
// La vue : le chevron au-dessus de sa tête se vide (match.js). Mesuré après : celui qui ne fait que fuir la garde huit secondes.
import { PAS } from './constantes.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Les réglages : le temps libre, et le temps où l'usure est entière (s) ; ce qu'elle change, entière. */
export const USURE = {
  libre: 3.5, plein: 7.5,
  vitesse: 0.2,            // sa vitesse balle au pied, en moins
  tacle: 4, porte: 0.12,   // les tentatives d'en face, en plus (fois) ; la portée de leur pied (m)
  reprend: 0.35,           // celui qu'une main dirige : d'où il la reprend, en plus (m)
  dribble: 0.6,            // ce que ses dribbles trompent, en moins
  presse: 0.08, deux: 0.4, // à partir de quand le presseur vient, puis le second
  colle: 0.35, loin: 8,    // la distance que le presseur lui laisse, en moins ; d'où le second vient, en plus (m)
};

/** L'usure d'un monde neuf : qui a la balle, depuis combien de temps (s). */
export const usureVide = () => ({ j: null, t: 0 });

/** Le coup d'envoi : personne ne l'a gardée (celui qui engage peut être le dernier à l'avoir eue avant). */
export function oublierUsure(m) { m.usure.j = null; m.usure.t = 0; for (const j of m.joueurs) j.usure = 0; }

/** Une fois par pas de jeu : p, le porteur (ou null). Écrit m.usure et j.usure. */
export function majUsure(m, p) {
  const U = m.usure, b = m.balle, avant = U.j;
  const compte = p && !p.gardien && b.garde == null && !m.arret && !m.duel && m.joueurs.some((o) => o !== p && o.e === p.e && !o.gardien && !o.absent);
  // un autre l'a touchée, un gardien l'a dans les mains, elle est arrêtée : tout repart de zéro
  if (b.garde != null || m.arret || m.duel || (b.dernier != null && b.dernier !== U.j)) { U.j = null; U.t = 0; }
  if (compte) { if (U.j !== p.i) { U.j = p.i; U.t = 0; } U.t += PAS; }
  if (avant != null && avant !== U.j) m.joueurs[avant].usure = 0;
  if (U.j != null) m.joueurs[U.j].usure = clamp((U.t - USURE.libre) / (USURE.plein - USURE.libre), 0, 1);
}
