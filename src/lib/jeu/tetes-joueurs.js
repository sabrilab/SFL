// Les vraies têtes des joueurs de la ligue (22/12/2026, Bola, vocal : « tu fais les avatars de tout le monde […] les 40
// joueurs les plus présents »). Chaque joueur a deux portraits stylés, de face et de profil, dans
// public/jeu/tetes/joueurs/ ; sa tête 3D est moulée dessus sur l'appareil (tete-maison.js), seulement quand il joue.
//
// index.json : le nom du joueur dans l'app (celui de la saison, « Selim laouadi », pas le nom affiché) → { tete, peau },
// le début du nom des deux fichiers et la teinte de repli. Un joueur n'y entre que s'il a accepté que sa carte sorte de
// l'app (consentements.hors_app) : le jeu est public. Sans tête ici, il garde une tête tirée au hasard.
import { poserTete } from './tete-tripo.js';

const DOSSIER = '/jeu/tetes/joueurs/';
let index = null;
const enCours = new Map();

const lire = async (f) => { const r = await fetch(DOSSIER + f); if (!r.ok) throw new Error(f); return r; };
/** Les joueurs qui ont une tête : nom → { tete, peau }. Vide si la liste ne se charge pas (elle sera redemandée). */
export async function joueursAvecTete() {
  index ??= lire('index.json').then((r) => r.json()).catch(() => { index = null; return {}; });
  return index;
}

/** L'apparence d'un joueur ({ peau, tete3d }, à passer dans creerMatch({ apparences })), sa tête prête. null s'il n'en a pas. */
export async function apparenceJoueur(nom) {
  const j = Object.entries(await joueursAvecTete()).find(([n]) => n === nom)?.[1];
  if (!j) return null;
  const id = `joueur-${j.tete}`;
  if (!enCours.has(nom)) enCours.set(nom, (async () => {
    const [face, profil] = await Promise.all(['face', 'profil'].map(async (v) => (await lire(`${j.tete}-${v}.webp`)).blob()));
    await poserTete(id, { face, profil });
  })());
  try { await enCours.get(nom); } catch { enCours.delete(nom); return null; }
  return { peau: j.peau, tete3d: id };
}
