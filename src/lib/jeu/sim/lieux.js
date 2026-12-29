// Les quatre lieux d'un match de Bola 27 (29/12/2026, Bola, vocal : « que tu rajoutes une map en salle de futsal, une map de beach
// soccer […] comme ça fera 4 pour le moment »). Un seul endroit qui dit ce qu'ils ont de différent, lu par la simulation (monde.js), par
// l'affichage (match.js) et par la page (app/jouer/lieux.ts) : un cinquième lieu, c'est une ligne ici, un décor et trois images.
//
// Le terrain, lui, ne change jamais : les mêmes lignes, les mêmes buts, les mêmes règles partout (22/12 : « le gameplay, il doit être
// unifié partout »). Ce qui change sous le pied se règle à la marge (constantes.js, SURFACES).
//
//   ouvert    des barrières d'un mètre et rien au-dessus : une balle qui passe par-dessus est dehors (ballon.js, barriere) ;
//             sans lui, des panneaux et un filet : la balle revient toujours
//   loin      jusqu'où roule une balle dehors, derrière la barrière (m) ; sans lui, BARRIERE.loin
//   surface   ce qu'il y a sous le ballon : 'herbe', 'parquet' ou 'sable'
//   soleil    en plein air : les visages filmés de près se tournent vers lui (fete.js, coupe.js, pause.js, final.js)
//   gens      des groupes au bord du terrain et un arbitre qui court le long (rendu/figurants.js, rendu/arbitre.js)
//   foule     ce qu'on entend du public (1 : une salle pleine)
//   arrivee   la caméra vient du dehors jusqu'au terrain avant le coup d'envoi (sinon, les cartes de la télé)
export const LIEUX = {
  salle: { surface: 'herbe', foule: 1 },
  hippodrome: { surface: 'herbe', ouvert: true, soleil: true, gens: true, arrivee: true, foule: 0.15 },
  futsal: { surface: 'parquet', ouvert: true, loin: 2.3, gens: true, arrivee: true, foule: 0.45 },
  plage: { surface: 'sable', ouvert: true, loin: 7, soleil: true, gens: true, arrivee: true, foule: 0.12 },
};
/** Le nom d'un lieu qu'on connaît (tout autre : le Stade BOLA). */
export const lieuDe = (nom) => (typeof nom === 'string' && Object.hasOwn(LIEUX, nom) ? nom : 'salle');
