// L'effectif d'une équipe pendant le match (22/12/2026, Bola, vocal : « mets peut-être un ou 2 joueurs sur le banc, avec
// lesquels on peut faire un changement », « changer peut-être aussi des compositions »). Pur : ni three, ni DOM.
//
// Le monde a toujours dix corps, cinq places par équipe (G D L R A). L'effectif dit QUI est à chaque place : sept joueurs,
// les places 5 et 6 sont le banc. Un changement échange deux joueurs : celui qui entre prend le corps, la course et le
// ballon de celui qui sort ; seule sa façon de jouer change (caractere.js), et son visage au rendu (match.js, sur l'événement
// « changement »). Comme en salle : changements volants, sans limite, et celui qui est sorti peut revenir.
//
// Le souffle : 1 au coup d'envoi ; courir le vide, marcher ou sortir le remplit. Au-dessus de FRAIS, rien ne change ; en
// dessous, les jambes sont plus lourdes, 10 % de vitesse en moins au pire. C'est ce qui donne un sens au banc.
//
// Les ordres (ordonner) : ce qu'un humain décide sur l'écran des compositions. Seul, ils s'appliquent tout de suite, même en
// pause ; à deux, ils voyagent dans son intention (reseau/synchro.js) et tombent au même pas sur les deux appareils.
// Une équipe sans effectif (le banc d'essai, la rue) joue comme avant, souffle compris.
import { CORPS } from './constantes.js';
import { NEUTRE, caractere } from './caractere.js';
import { ORDRE_DISPOSITIFS, ORDRE_PLANS, choisirPlan, choisirDispositif } from './tactique.js';
import { passerCoupe } from './coupe.js';
import { passerFete } from './fete.js';
import { passerFinal } from './final.js';
import { passerPause } from './pause.js';
import { hypot } from './maths.js';

/** Au-dessus, il est frais. */
const FRAIS = 0.8, LOURD = 0.1;

/** equipes : [[six stats] × 7, × 2] ; null : pas d'effectif. */
export function creerEffectifs(equipes) {
  return equipes?.map((S) => ({ S, place: S.map((_, i) => i), souffle: S.map(() => 1) })) ?? null;
}

/** Le joueur de la place k (0 à 4) de l'équipe e entre dans son corps : son caractère, son poids, son souffle. */
export function poserJoueur(m, e, k) {
  const j = m.joueurs[e * 5 + k], E = m.effectif?.[e], i = E?.place[k];
  j.k = E ? caractere(E.S[i]) : NEUTRE;
  j.m = (j.gardien ? CORPS.masseGardien : CORPS.masse) * j.k.masse;
  j.souffle = E ? E.souffle[i] : 1;
  alourdir(j);
}
const alourdir = (j) => { j.frais = j.souffle >= FRAIS ? 1 : 1 - (LOURD * (FRAIS - j.souffle)) / FRAIS; };

/** Les places a et b (0 à 6) échangent leurs joueurs. Faux si l'échange n'a pas de sens. */
export function changement(m, e, a, b) {
  const E = m.effectif?.[e], n = E?.place.length ?? 0;
  if (!E || a === b || ![a, b].every((k) => Number.isInteger(k) && k >= 0 && k < n) || (a > 4 && b > 4)) return false;
  for (const k of [a, b]) if (k < 5) E.souffle[E.place[k]] = m.joueurs[e * 5 + k].souffle;
  const x = E.place[a]; E.place[a] = E.place[b]; E.place[b] = x;
  for (const k of [a, b]) if (k < 5) poserJoueur(m, e, k);
  m.ev('changement', { e, a, b });
  return true;
}

/**
 * Le souffle de tous, un pas de dt : il part avec le cube de la vitesse (36 s de sprint à fond le vident, un match normal en
 * prend un sixième par minute et demie) ; marcher et le banc le rendent. (26/12 : 40 s, et un tiers de plus rendu en marchant, avant que les
 * joueurs sans ballon se calment : ils ne se fatiguaient plus, et l'ordinateur ne changeait plus personne à la mi-temps)
 */
export function pasSouffle(m, dt) {
  if (!m.effectif) return;
  for (const j of m.joueurs) {
    if (j.absent) continue;
    const s = hypot(j.v.x, j.v.z), u = s / CORPS.vSprint;
    j.souffle += dt * (s < 1.5 ? j.k.souffle / 450 : -(u * u * u) / (36 * j.k.souffle));
    j.souffle = j.souffle < 0 ? 0 : j.souffle > 1 ? 1 : j.souffle;
    alourdir(j);
  }
  for (const E of m.effectif) for (let k = 5; k < E.place.length; k++) { const i = E.place[k]; E.souffle[i] = Math.min(1, E.souffle[i] + dt / 60); }
}
/** La mi-temps rend du souffle à tous. */
export function souffler(m, de) {
  if (m.effectif) for (const j of m.joueurs) { j.souffle = Math.min(1, j.souffle + de); alourdir(j); }
}

/** Le souffle d'un joueur de l'effectif, où qu'il soit (l'écran des compositions). */
export function souffleDe(m, e, i) {
  const E = m.effectif?.[e], k = E ? E.place.indexOf(i) : -1;
  return k < 0 ? 1 : k < 5 ? m.joueurs[e * 5 + k].souffle : E.souffle[i];
}

/** L'entraîneur d'une équipe de l'IA : son joueur de champ le plus fatigué sort si un remplaçant est nettement plus frais. */
export function entraineur(m, e, seuil) {
  const E = m.effectif?.[e];
  if (!E || m.humains[e]) return;
  let a = -1, b = -1;
  for (let k = 1; k < 5; k++) if (m.joueurs[e * 5 + k].souffle < (a < 0 ? seuil : m.joueurs[e * 5 + a].souffle)) a = k;
  for (let k = 5; k < E.place.length; k++) if (b < 0 || E.souffle[E.place[k]] > E.souffle[E.place[b]]) b = k;
  if (a > 0 && b > 0 && E.souffle[E.place[b]] > m.joueurs[e * 5 + a].souffle + 0.25) changement(m, e, a, b);
}

/**
 * Un ordre d'un humain pour son équipe : { changement: [a, b] }, { dispositif }, { plan }, { pret } (la mi-temps), { passer } (la fête d'un but). Il peut
 * venir d'un autre appareil : ce qui n'existe pas est ignoré.
 */
export function ordonner(m, e, o) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o.changement)) changement(m, e, o.changement[0], o.changement[1]);
  if (ORDRE_DISPOSITIFS.includes(o.dispositif)) choisirDispositif(m, e, o.dispositif);
  if (ORDRE_PLANS.includes(o.plan)) choisirPlan(m, e, o.plan);
  if (o.pret && m.phase === 'mitemps') m.pret[e] = true;
  if (o.passer) { if (m.phase === 'but') passerFete(m, e); else if (m.phase === 'fin') passerFinal(m, e); else if (m.phase === 'mitemps') passerPause(m); else passerCoupe(m); } // (23/12) il a assez vu la fête du but, le plan de coupe, la mi-temps, ou la fin
}
