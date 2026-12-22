// Ce que vendent les boutiques de la ville (22/12/2026, Sabri : « il marche et hop, il rentre dans la boutique […] des
// paires de crampons […] ce qui nous permettra de faire du placement de produits »). Payé en pièces du jeu, jamais en
// argent. Pour une marque partenaire : une ligne de plus, avec `marque` (le nom affiché au-dessus du produit) ; rien
// d'autre à changer. Aucune vraie marque ici sans contrat signé.
export const OBJETS = [
  { id: 'crampons-nuit', rayon: 'crampons', nom: 'Nuit', prix: 0, couleur: '#1b1b1e' },
  { id: 'crampons-craie', rayon: 'crampons', nom: 'Craie', prix: 80, couleur: '#f4f3ee' },
  { id: 'crampons-braise', rayon: 'crampons', nom: 'Braise', prix: 120, couleur: '#ff7a3c' },
  { id: 'crampons-glace', rayon: 'crampons', nom: 'Glace', prix: 120, couleur: '#8fd0e8' },
  { id: 'crampons-gazon', rayon: 'crampons', nom: 'Gazon', prix: 160, couleur: '#3f8a4a' },
  { id: 'crampons-or', rayon: 'crampons', nom: 'Finale', prix: 400, couleur: '#c9a24a' },
  // gagnés avec un album complet (collection.js) : jamais en rayon
  { id: 'crampons-brique', rayon: 'crampons', nom: 'Brique', prix: 0, couleur: '#b4432e', album: 'nord' },
  { id: 'crampons-carnaval', rayon: 'crampons', nom: 'Carnaval', prix: 0, couleur: '#ffcf1f', album: 'rio' },
  { id: 'crampons-neon', rayon: 'crampons', nom: 'Néon', prix: 0, couleur: '#ff2f86', album: 'tokyo' },
  { id: 'maillot-noirs', rayon: 'maillot', nom: 'Noirs', prix: 0, tenue: 'noirs' },
  { id: 'maillot-blancs', rayon: 'maillot', nom: 'Blancs', prix: 0, tenue: 'blancs' },
  { id: 'maillot-dz', rayon: 'maillot', nom: 'Algérie', prix: 150, tenue: 'dz', serie: 'Afrique 27' },
  { id: 'maillot-ma', rayon: 'maillot', nom: 'Maroc', prix: 150, tenue: 'ma', serie: 'Afrique 27' },
  { id: 'maillot-sn', rayon: 'maillot', nom: 'Sénégal', prix: 150, tenue: 'sn', serie: 'Afrique 27' },
  { id: 'maillot-cm', rayon: 'maillot', nom: 'Cameroun', prix: 150, tenue: 'cm', serie: 'Afrique 27' },
  { id: 'maillot-ci', rayon: 'maillot', nom: 'Côte d’Ivoire', prix: 150, tenue: 'ci', serie: 'Afrique 27' },
  { id: 'maillot-ml', rayon: 'maillot', nom: 'Mali', prix: 150, tenue: 'ml', serie: 'Afrique 27' },
];
export const objet = (id) => OBJETS.find((o) => o.id === id) ?? null;
export const rayon = (r) => OBJETS.filter((o) => !o.album && o.rayon === (r === 'maillots' ? 'maillot' : r));
/** Ce que vend une boutique, un produit par socle (boutique.js). */
export const enVente = (mission) => rayon(mission.rayon).filter((o) => o.rayon === 'crampons' || o.serie).slice(0, 6);
