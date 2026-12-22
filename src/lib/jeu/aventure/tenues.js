// Les tenues du mode histoire (22/12/2026) : les douze pays de la collection Afrique 27, l'équipe des Invaincues, les Rois
// de la salle, et les équipes du voyage. Même coupe que le maillot de la ligue (maillot.js), d'autres couleurs ; pas
// d'écusson de fédération ni de club. Chaque tenue a son double inversé (« dz2 »), pour l'équipe d'en face quand les deux
// couleurs se ressemblent (couleurs.js, tenuesDuMatch).
import { ajouterKits } from '../maillot.js';
import { TEINTE } from '../personnage.js';
import { COULEURS, clair, rvb } from './couleurs.js';

const kits = {};
for (const [k, [fond, lisere, num, short]] of Object.entries(COULEURS)) {
  const f = rvb(fond), l = rvb(lisere);
  const faire = (a, b, n) => ({ fond: a, rayure: a.map((v) => Math.round(clair(a) ? v * 0.945 : v + (255 - v) * 0.05)), lisere: b, num: n, bola: clair(a) ? '#111113' : '#f2f2f0', logo: clair(a) ? 'blancs' : 'noirs' });
  kits[k] = faire(f, l, num); kits[k + '2'] = faire(l, f, fond);
  TEINTE[k] = { maillot: fond, short, chaussettes: fond }; TEINTE[k + '2'] = { maillot: lisere, short: lisere, chaussettes: lisere };
}
ajouterKits(kits);

/** Une joueuse : la même tête tirée au hasard, les traits plus fins, les cheveux attachés, longs ou en deux chignons (tete-kit.js), et sa silhouette (personnage.js). */
export const auFeminin = (a, k) => Object.assign(a, { elle: 1, forme: ['ovale', 'coeur', 'losange'][k % 3], machoire: -1, menton: -0.8, joues: 0.25, nez: -0.9, sourcils: -1, levres: 0.75, oreilles: -0.6, cheveux: ['locks', 'long', 'locks', 'afro', 'long'][k % 5], barbe: 'aucune', carrure: -0.6, taille: -0.75 + 0.25 * (k % 3) });
