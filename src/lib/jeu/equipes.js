// Qui joue ce match (22/12/2026, Bola, vocal : « mettre des vrais noms de joueurs qu'on a dans l'appli », « voir la
// composition des gars, de l'équipe », « un ou 2 joueurs sur le banc »). Pur : ni three, ni DOM, ni réseau.
//
// Une équipe est une liste de sept, dans l'ordre des places du moteur (G D L R A) puis le banc. Chacun :
//   { nom, poste, stats { VIT … PHY }, note, numero, tete (sa vraie tête, tetes-joueurs.js, ou null), qui }
//   qui : 'ligue' (un vrai joueur, joueurs-ligue.js), 'toi', 'pote' (l'autre appareil), 'invente' (le mode histoire).
//
// Toi : ta place est la pointe (place 4). Avec un nom ou un avatar à toi, tu prends la place du joueur que le tirage y avait
// mis, et ses stats si tu n'as pas les tiennes : les deux équipes restent de même force ; lui passe au banc. Sans rien, tu
// joues avec lui, sa tête et son nom. Même règle pour ton pote en ligne.
//
// En ligne, les deux appareils doivent jouer avec les mêmes stats au point près (sim/caractere.js change les courses) :
// l'hôte envoie ses deux équipes (versReseau), l'invité les relit (duReseau, qui remet tout dans les bornes : c'est une
// donnée venue d'un autre appareil) ; cleDe dit si un match chargé est bien celui-là.
import { creerFlux } from './sim/hasard.js';
import { CLES, MOYENNE } from './sim/caractere.js';
import { tirerEquipes, joueurDeLaLigue, noteDe, NUMEROS_PLACE } from './joueurs-ligue.js';

/** La place de « toi » dans son équipe. */
export const POINTE = 4;

/** Le numéro va avec la place ; celui d'un humain qui a le sien reste à lui, et qui le portait prend l'autre. */
const numeroter = (eq) => eq.map((E) => {
  const sien = E[POINTE].numero, pris = NUMEROS_PLACE.indexOf(sien);
  return E.map((p, i) => ({ ...p, numero: sien == null ? NUMEROS_PLACE[i] : i === POINTE ? sien : i === pris ? NUMEROS_PLACE[POINTE] : NUMEROS_PLACE[i] }));
});
const deLaLigue = (j) => ({ nom: j.nom, poste: j.poste, stats: j.stats, note: j.note, tete: j.tete, qui: 'ligue' });

/** Un humain (toi ou ton pote) à la pointe de l'équipe E : { nom, avatar, stats, jeu, poste, note, numero }. Rien de tout ça : inchangée. jeu : ce qu'il a sur le terrain, si ce ne sont pas les stats de sa carte (le mode histoire). */
function poserHumain(E, h, qui) {
  if (!h || !(h.nom || h.avatar || h.stats)) return E;
  const vrai = joueurDeLaLigue(h.nom), sorti = E[POINTE], stats = h.stats ?? vrai?.stats ?? sorti.stats;
  const out = [...E];
  out[POINTE] = { nom: vrai?.nom ?? h.nom ?? (qui === 'toi' ? 'Toi' : 'Ton pote'), poste: h.poste ?? vrai?.poste ?? sorti.poste, stats, note: h.note ?? noteDe(stats), tete: vrai?.tete ?? null, numero: h.numero, qui, ...(h.jeu && { jeu: h.jeu }) };
  // celui qui cède sa place va au banc, à la place du moins fort (jamais d'une vraie tête)
  const b = [5, 6].filter((i) => !E[i].tete).sort((a, c) => E[a].note - E[c].note)[0];
  if (b != null && (sorti.tete || sorti.note >= E[b].note)) out[b] = sorti;
  return out;
}

/** Les deux équipes d'un match de la ligue. camp : ton équipe (0 les Noirs) ; toi, pote : { nom, avatar, stats }. */
export function composer(graine, { camp = 0, toi = null, pote = null } = {}) {
  const eq = tirerEquipes(graine, { sans: [toi?.nom, pote?.nom] }).map((E) => E.map(deLaLigue));
  eq[camp] = poserHumain(eq[camp], toi, 'toi');
  eq[1 - camp] = poserHumain(eq[1 - camp], pote, 'pote');
  return numeroter(eq);
}

// ── le mode histoire : des adversaires inventés ──
const PRENOMS = {
  nord: ['Moussa', 'Karim', 'Ibou', 'Théo', 'Issa', 'Bilel', 'Amadou', 'Kévin', 'Cheikh', 'Idriss', 'Malik', 'Enzo', 'Samba', 'Rayan', 'Lamine', 'Hugo'],
  rio: ['Beto', 'Rafa', 'Caio', 'Duda', 'Thiago', 'Leo', 'Vini', 'Zeca', 'Nando', 'Tuca', 'Edu', 'Bruno', 'Guga', 'Juca'],
  tokyo: ['Ren', 'Haruto', 'Sora', 'Kaito', 'Yuki', 'Daiki', 'Riku', 'Takumi', 'Shun', 'Itsuki', 'Kenta', 'Naoki', 'Hiro', 'Jun'],
  elles: ['Inès', 'Lina', 'Awa', 'Nora', 'Jade', 'Maya', 'Sofia', 'Yasmine', 'Fatou', 'Camille', 'Assia', 'Sarah', 'Kadi', 'Manon', 'Rim', 'Léa'],
  elasRio: ['Júlia', 'Bia', 'Carol', 'Tainá', 'Luana', 'Rafaela', 'Marta', 'Duda', 'Nina', 'Lara', 'Ju', 'Clara', 'Isa', 'Gabi'],
};
// ce qui distingue chaque place, en points de carte (VIT TIR PAS DRI DEF PHY)
const ACCENTS = [[-1, -5, 1, -5, 6, 4], [-1, -5, 0, -3, 6, 3], [4, -1, 2, 3, -3, -3], [0, 1, 5, 2, -2, -4], [3, 6, -2, 3, -6, 0]];
const POSTES = ['G', 'DC', 'AG', 'MC', 'AT'];

/**
 * Sept joueurs inventés, autour de la carte moyenne de la ligue : chacun a son caractère, l'équipe reste neutre, et la
 * difficulté de la mission reste celle de `force` (creerMonde). La note montrée, elle, suit la force.
 */
export function inventer(graine, e, { liste = 'nord', force = 1 } = {}) {
  const r = creerFlux(graine, `invente${e}`), noms = [...PRENOMS[liste]];
  return Array.from({ length: 7 }, (_, i) => {
    const k = i < 5 ? i : 1 + Math.floor(r.u() * 4), nom = noms.splice(Math.floor(r.u() * noms.length), 1)[0];
    const brut = ACCENTS[k].map((a) => a + Math.round(r.entre(-3, 3))), moy = Math.round(brut.reduce((a, b) => a + b, 0) / 6);
    const stats = Object.fromEntries(CLES.map((c, n) => [c, MOYENNE[c] + brut[n] - moy]));
    return { nom, poste: POSTES[k], stats, note: Math.max(60, Math.min(97, noteDe(stats) + Math.round((force - 1) * 30))), tete: null, qui: 'invente' };
  });
}

/** Les deux équipes d'une mission. vrais : [coéquipiers, adversaires] sont-ils de vrais joueurs ; femmes ; monde ; force. */
export function composerMission(graine, { toi = null, vrais = [false, false], femmes = false, monde = 'nord', force = 1 } = {}) {
  const L = tirerEquipes(graine, { sans: [toi?.nom] }), liste = femmes ? (monde === 'rio' ? 'elasRio' : 'elles') : PRENOMS[monde] ? monde : 'nord';
  const eq = [0, 1].map((e) => (vrais[e] && !femmes ? L[e].map(deLaLigue) : inventer(graine, e, { liste, force: e ? force : 1 })));
  if (!vrais[0] && !vrais[1]) { // le même prénom des deux côtés : l'adversaire en change
    const pris = new Set(eq[0].map((p) => p.nom)), libres = PRENOMS[liste].filter((n) => !pris.has(n) && !eq[1].some((p) => p.nom === n));
    for (const p of eq[1]) if (pris.has(p.nom)) p.nom = libres.shift() ?? p.nom;
  }
  eq[0] = poserHumain(eq[0], { ...toi, nom: toi?.nom || 'Toi' }, 'toi');
  return numeroter(eq);
}

// ── à deux, en ligne ──
/** Ce que l'hôte envoie : [[nom ou null pour un humain sans nom, poste, six stats, note, tete ou null] × 7] × 2. */
export function versReseau(eq) {
  return eq.map((E) => E.map((p) => [(p.qui === 'toi' && p.nom === 'Toi') || p.nom === 'Ton pote' ? null : p.nom, p.poste, CLES.map((c) => p.stats[c]), p.note, p.tete, p.qui === 'toi' || p.qui === 'pote' ? 1 : 0]));
}
const entier = (v, a, b, d) => (Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d);
/** Ce que l'invité (ou l'hôte, sur sa propre liste) en fait ; camp : l'équipe de cet appareil. null si ce n'est pas une liste d'équipes. */
export function duReseau(l, camp) {
  if (!Array.isArray(l) || l.length !== 2 || l.some((E) => !Array.isArray(E) || E.length !== 7 || E.some((p) => !Array.isArray(p) || !Array.isArray(p[2])))) return null;
  return numeroter(l.map((E, e) => E.map(([nom, poste, s, note, tete, humain], i) => {
    const qui = humain && i === POINTE ? (e === camp ? 'toi' : 'pote') : 'ligue';
    const stats = Object.fromEntries(CLES.map((c, k) => [c, entier(s[k], 30, 99, MOYENNE[c])]));
    return {
      nom: typeof nom === 'string' && nom.trim() ? nom.trim().slice(0, 18) : qui === 'toi' ? 'Toi' : qui === 'pote' ? 'Ton pote' : '?',
      poste: typeof poste === 'string' && /^[A-Z/]{1,7}$/.test(poste) ? poste : 'MC', stats, note: entier(note, 30, 99, noteDe(stats)),
      tete: typeof tete === 'string' ? tete.slice(0, 24) : null, qui,
    };
  })));
}
/** Ce qui compte pour la simulation : les stats, dans l'ordre. Deux appareils d'accord là-dessus jouent le même match. */
export const cleDe = (eq) => (eq ? eq.map((E) => E.map((p) => CLES.map((c) => p.stats[c]).join('.')).join('/')).join('|') : '');
