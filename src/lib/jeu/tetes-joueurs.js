// Les vraies têtes des joueurs de la ligue (22/12/2026, Bola, vocal : « tu fais les avatars de tout le monde […] les 40
// joueurs les plus présents »). Chaque joueur a deux portraits stylés, de face et de profil, dans
// public/jeu/tetes/joueurs/ ; sa tête 3D est moulée dessus sur l'appareil (tete-maison.js), seulement quand il joue.
//
// index.json : la clé du joueur (joueurs-ligue.js : son nom affiché, ou la clé de sa tête) → { tete, peau }, le début du
// nom des deux fichiers et la teinte de repli ; ou, tant qu'il n'a pas sa tête, son allure pour celle du kit (peau,
// cheveux, teinteCheveux, barbe, forme, carrure : tete-pate.js), relevée à l'œil sur sa photo du studio. Un joueur n'y entre que s'il a accepté que sa carte sorte de
// l'app (consentements.hors_app) : le jeu est public. Absent d'ici : null, à l'appelant de choisir.
import { poserTete } from './tete-tripo.js';

const DOSSIER = '/jeu/tetes/joueurs/';
let index = null;
const enCours = new Map();

const lire = async (f) => { const r = await fetch(DOSSIER + f); if (!r.ok) throw new Error(f); return r; };
/** Toute la liste : clé → { tete, peau } ou l'allure du kit. Vide si elle ne se charge pas (elle sera redemandée). */
async function toute() {
  index ??= lire('index.json').then((r) => r.json()).catch(() => { index = null; return {}; });
  return index;
}

/** Les joueurs qui ont leur vraie tête : clé → { tete, peau }. */
export async function joueursAvecTete() {
  return Object.fromEntries(Object.entries(await toute()).filter(([, j]) => j.tete));
}

/**
 * L'apparence d'un joueur, à passer dans creerMatch({ apparences }) : { peau, tete3d } avec sa vraie tête prête, ou son
 * allure pour la tête du kit. null s'il n'est pas dans la liste, ou si sa tête ne se charge pas.
 */
export async function apparenceJoueur(nom, avecTete3d = false) {
  const j = Object.entries(await toute()).find(([n]) => n === nom)?.[1];
  if (!j) return null;
  if (!avecTete3d || !j.tete) { const { tete: _, ...allure } = j; void _; return allure; }
  const id = `joueur-${j.tete}`;
  if (!enCours.has(nom)) enCours.set(nom, (async () => {
    const [face, profil] = await Promise.all(['face', 'profil'].map(async (v) => (await lire(`${j.tete}-${v}.webp`)).blob()));
    await poserTete(id, { face, profil });
  })());
  try { await enCours.get(nom); } catch { enCours.delete(nom); return null; }
  return { peau: j.peau, tete3d: id };
}
