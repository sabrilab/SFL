// Les missions du mode histoire (22/12/2026) : où elles sont, ce qu'on y joue, ce qu'elles rapportent. Pur, sans DOM.
//
// Le fil (Ilyes et Sabri, vocal du 22/12) : il manque un joueur. Chaque carte qui flotte au-dessus de la ville est un
// match, un défi ou une boutique. On tombe du ciel, on choisit sa carte, on se pose, on joue.
//
//   les petites missions, dans la rue : type « jongles » (la balle ne tombe pas) et « duel » (un contre un). Elles
//     rapportent des pièces, et apprennent les touches ;
//   les grosses : type « match », du cinq contre cinq sur un vrai terrain. Elles seules rapportent de l'XP, donc la note ;
//   les boutiques : type « boutique » ; on y entre à pied, on y dépense ses pièces.
//
// Les lieux sont vrais (cartes de l'IGN, terrains de l'application) ; les équipes et les gens sont inventés. Un vrai club,
// une vraie marque, un vrai joueur n'entrent ici qu'avec leur accord.
//
// niveau (1 à 5) : la difficulté affichée ; force : ce que la simulation en fait (sim/ia.js, 1 = l'adversaire normal).

export const MISSIONS = [
  // ── Roubaix ──
  { id: 'baudelaire', type: 'jongles', monde: 'nord', ville: 'roubaix', lat: 50.67905, lon: 3.17005, lieu: 'Lycée Baudelaire', titre: '30 passes', mot: 'On est trois. Il en manque un. La balle ne tombe pas.', but: 30, pieces: 60, niveau: 1 },
  { id: 'quartier', type: 'match', monde: 'nord', ville: 'roubaix', lat: 50.68248, lon: 3.17843, lieu: 'City du quartier', titre: 'Il manque 1', mot: 'Ils sont quatre depuis une heure. Tu fais le cinquième.', adverse: 'Ceux d’en face', xp: 120, pieces: 40, niveau: 2, force: 0.9 },
  { id: 'barbieux', type: 'duel', monde: 'nord', ville: 'roubaix', lat: 50.6779, lon: 3.1650, lieu: 'Parc Barbieux', titre: 'Un contre un', mot: 'Deux sacs, un but. Le premier à trois.', but: 3, pieces: 50, niveau: 2 },
  { id: 'grand-place', type: 'jongles', monde: 'nord', ville: 'roubaix', lat: 50.69118, lon: 3.17395, lieu: 'Grand-Place', titre: 'Le cercle', mot: 'Devant la mairie, tout le monde regarde. Cinquante.', but: 50, pieces: 110, niveau: 3 },
  { id: 'afrique', type: 'match', monde: 'nord', ville: 'roubaix', lat: 50.70284, lon: 3.17432, lieu: 'Terrain Dombasle', titre: 'Afrique 27', mot: 'Choisis ton pays. Trois matchs, une coupe.', tournoi: 3, xp: 400, pieces: 200, niveau: 3, force: 1 },
  { id: 'capitaine', type: 'match', monde: 'nord', ville: 'roubaix', lat: 50.68435, lon: 3.17587, lieu: 'Terrain de Bouvines', titre: 'Les Numéros 10', mot: 'Elles sont invaincues depuis septembre. Elles cherchent une cinquième.', equipe: 'feminine', adverse: 'Les Invaincues', tenueAdverse: 'invaincues', xp: 180, pieces: 60, niveau: 3, force: 1 },
  { id: 'condition', type: 'duel', monde: 'nord', ville: 'roubaix', lat: 50.69101, lon: 3.19025, lieu: 'Condition publique', titre: 'Le mur', mot: 'Personne ne l’a passé ce mois-ci.', but: 3, pieces: 90, niveau: 4 },
  { id: 'dubly', type: 'match', monde: 'nord', ville: 'roubaix', lat: 50.69659, lon: 3.17825, lieu: 'Salle Dubly', titre: 'Les Rois de la salle', mot: 'En salle, à Roubaix, personne ne les bat.', adverse: 'Les Rois', tenue: 'blancs', tenueAdverse: 'rois', salle: true, xp: 500, pieces: 250, niveau: 5, force: 1.45 },
  { id: 'boutique-bola', type: 'boutique', monde: 'nord', ville: 'roubaix', lat: 50.6901, lon: 3.17505, lieu: 'Grand-Rue', titre: 'Bola', rayon: 'maillots' },
  { id: 'boutique-crampons', type: 'boutique', monde: 'nord', ville: 'roubaix', lat: 50.6816, lon: 3.1737, lieu: 'Avenue Le Nôtre', titre: 'Crampons', rayon: 'crampons' },
  // ── Marcq-en-Barœul ──
  { id: 'hippodrome', type: 'match', monde: 'nord', ville: 'marcq', osm: true, lat: 50.6651, lon: 3.0946, lieu: 'Hippodrome', titre: 'Le dimanche', mot: 'Dix sur la pelouse. La ligue commence ici.', adverse: 'Les Blancs', decor: 'hippodrome', xp: 200, pieces: 60, niveau: 3, force: 1 },
  { id: 'marcq-duel', type: 'duel', monde: 'nord', ville: 'marcq', lat: 50.6673, lon: 3.0968, lieu: 'Marcq', titre: 'Un contre un', mot: 'Le perdant porte les chasubles.', but: 3, pieces: 60, niveau: 3 },
  // ── Péronne-en-Mélantois ──
  { id: 'finale', type: 'match', monde: 'nord', ville: 'peronne', lat: 50.561726, lon: 3.173175, lieu: 'Rue du Marais', titre: 'La finale', mot: 'Le 27 décembre. Les points comptent triple.', adverse: 'Les Blancs', or: true, xp: 900, pieces: 300, niveau: 4, force: 1.2 },
  { id: 'peronne-jongles', type: 'jongles', monde: 'nord', ville: 'peronne', lat: 50.5640, lon: 3.1712, lieu: 'La place', titre: 'L’échauffement', mot: 'Avant la finale, on fait tourner.', but: 20, pieces: 40, niveau: 1 },
  // ── le voyage : Rio, puis Tokyo ──
  { id: 'rio-altinha', type: 'jongles', monde: 'rio', ville: 'rio', lat: -22.97112, lon: -43.18273, lieu: 'Plage de Copacabana', titre: 'L’altinha', mot: 'Ici, le cercle se joue sur le sable, face à la mer.', but: 40, pieces: 90, niveau: 2 },
  { id: 'rio-duel', type: 'duel', monde: 'rio', ville: 'rio', lat: -22.96905, lon: -43.18385, lieu: 'Praça Serzedelo Correia', titre: 'Un contre un', mot: 'Il a dribblé tout le quartier. Il t’attend.', but: 3, pieces: 90, niveau: 4 },
  { id: 'rio-rua', type: 'match', monde: 'rio', ville: 'rio', lat: -22.96976, lon: -43.18030, lieu: 'Le sable de Copacabana', titre: 'Futebol de rua', mot: 'Ils jouent là tous les soirs, dos à la mer.', adverse: 'La Rua', tenueAdverse: 'br', xp: 300, pieces: 120, niveau: 4, force: 1.15 },
  { id: 'rio-meninas', type: 'match', monde: 'rio', ville: 'rio', lat: -22.96682, lon: -43.19041, lieu: 'Praça Edmundo Bittencourt', titre: 'As Meninas', mot: 'Cinq filles, un terrain, zéro défaite.', equipe: 'feminine', tenue: 'invaincues', adverse: 'As Meninas', tenueAdverse: 'br', xp: 260, pieces: 100, niveau: 3, force: 1.05 },
  { id: 'tokyo-carrefour', type: 'jongles', monde: 'tokyo', ville: 'tokyo', lat: 35.65915, lon: 139.70065, lieu: 'Carrefour de Shibuya', titre: 'Le feu rouge', mot: 'Tout le monde traverse. La balle ne tombe pas.', but: 50, pieces: 120, niveau: 3 },
  { id: 'tokyo-duel', type: 'duel', monde: 'tokyo', ville: 'tokyo', lat: 35.66035, lon: 139.69835, lieu: 'Center-gai', titre: 'Un contre un', mot: 'Une ruelle, deux sacs, pas d’excuse.', but: 3, pieces: 110, niveau: 5 },
  { id: 'tokyo-yoyogi', type: 'match', monde: 'tokyo', ville: 'tokyo', lat: 35.66352, lon: 139.69784, lieu: 'Yoyogi', titre: 'La nuit de Yoyogi', mot: 'Ils ne parlent pas. Ils courent.', tenue: 'blancs', adverse: 'Shibuya Five', tenueAdverse: 'jp', xp: 380, pieces: 150, niveau: 4, force: 1.25 },
];
/** Les mondes où l'on peut tomber. */
export const MONDES = [
  { id: 'nord', nom: 'Roubaix', pays: 'Roubaix, Marcq, Péronne', image: '/jeu/menu/monde-nord.webp' },
  { id: 'rio', nom: 'Rio', pays: 'Brésil', image: '/jeu/menu/monde-rio.webp' },
  { id: 'tokyo', nom: 'Tokyo', pays: 'Japon', image: '/jeu/menu/monde-tokyo.webp' },
];
export const mission = (id) => MISSIONS.find((m) => m.id === id) ?? null;
export const estRue = (m) => m.type === 'jongles' || m.type === 'duel';

/** Les nations d'Afrique 27 (la collection de la boutique : lib/sfl/pack-afrique.ts), avec les couleurs de leur maillot. */
export const NATIONS = [
  { id: 'dz', nom: 'Algérie', maillot: 'dz' }, { id: 'ma', nom: 'Maroc', maillot: 'ma' }, { id: 'sn', nom: 'Sénégal', maillot: 'sn' }, { id: 'ci', nom: 'Côte d’Ivoire', maillot: 'ci' },
  { id: 'cm', nom: 'Cameroun', maillot: 'cm' }, { id: 'ml', nom: 'Mali', maillot: 'ml' }, { id: 'ng', nom: 'Nigeria', maillot: 'ng' }, { id: 'eg', nom: 'Égypte', maillot: 'eg' },
  { id: 'za', nom: 'Afrique du Sud', maillot: 'za' }, { id: 'ke', nom: 'Kenya', maillot: 'ke' }, { id: 'ug', nom: 'Ouganda', maillot: 'ug' }, { id: 'tz', nom: 'Tanzanie', maillot: 'tz' },
];
const TOURS = ['Quart', 'Demie', 'Finale'];
/** Le tableau d'un tournoi : trois adversaires tirés parmi les autres nations, de plus en plus forts. */
export function tableau(nation, graine = 27) {
  const l = NATIONS.filter((n) => n.id !== nation); let s = graine >>> 0;
  const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  return TOURS.map((tour, k) => ({ tour, nation: l.splice(Math.floor(r() * l.length), 1)[0].id, force: [0.9, 1.05, 1.25][k] }));
}
