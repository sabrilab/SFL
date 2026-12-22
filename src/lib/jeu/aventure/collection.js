// Ce qu'on trouve chez les gens (22/12/2026, Ilyes : « trouver dedans de l'argent, des artefacts, des trucs à
// collectionner »). Pur : ni three, ni DOM ; le banc le vérifie. Les objets en 3D sont dans tresors.js.
//
//   les fouilles   un tiroir, un canapé, une glacière : des pièces, quelquefois un artefact, comme sur les vrais terrains.
//                  Vidé, il le reste jusqu'au lendemain. Le même endroit donne la même chose toute la journée : recharger la
//                  page ne sert à rien ;
//   les trésors    un objet du coin, posé en vue dans chaque maison, à prendre une fois pour toutes. Huit par pays. Les
//                  maisons d'un pays se les partagent : on ne les trouve pas tous au même endroit ;
//   l'album        un pays complet donne une paire de crampons qui ne se vend pas (objets.js, album).
//
// Un vrai terrain reste ce qui fait vraiment monter la carte (artefacts.js) : ici, deux points au plus par statistique.
import { ARTEFACTS } from './artefacts.js';
import { OBJETS } from './objets.js';

export const TRESORS = {
  nord: [
    { id: 'bobine', nom: 'La bobine de laine' }, { id: 'pave', nom: 'Le pavé' }, { id: 'pigeon', nom: 'Le pigeon voyageur' }, { id: 'frites', nom: 'Le cornet de frites' },
    { id: 'geant', nom: 'Le géant' }, { id: 'trompette', nom: 'La trompette' }, { id: 'bourle', nom: 'La bourle' }, { id: 'cheminee', nom: 'La cheminée' },
  ],
  rio: [
    { id: 'pipa', nom: 'Le cerf-volant' }, { id: 'coco', nom: 'La coco' }, { id: 'berimbau', nom: 'Le berimbau' }, { id: 'bonde', nom: 'Le tramway jaune' },
    { id: 'ara', nom: 'L’ara' }, { id: 'pandeiro', nom: 'Le pandeiro' }, { id: 'toupie', nom: 'La toupie' }, { id: 'vinyle', nom: 'Le vinyle' },
  ],
  tokyo: [
    { id: 'maneki', nom: 'Le maneki-neko' }, { id: 'daruma', nom: 'Le daruma' }, { id: 'robot', nom: 'Le robot' }, { id: 'ramen', nom: 'Le ramen' },
    { id: 'lanterne', nom: 'La lanterne' }, { id: 'kokeshi', nom: 'La kokeshi' }, { id: 'eventail', nom: 'L’éventail' }, { id: 'koinobori', nom: 'Les carpes' },
  ],
};
export const MONDES_ALBUM = Object.keys(TRESORS), TOUS = MONDES_ALBUM.flatMap((m) => TRESORS[m].map((t) => ({ ...t, monde: m })));
export const tresor = (id) => TOUS.find((t) => t.id === id) ?? null;
/** Ce que rapporte un pays complet : un objet du vestiaire (objets.js). */
export const prime = (monde) => OBJETS.find((o) => o.album === monde) ?? null;

// d'une ville à l'autre, les premières maisons n'ont pas les mêmes trésors
const DECALE = { roubaix: 0, marcq: 3, peronne: 5 };
/** Le trésor de la k-ième maison d'une ville. */
export const tresorDe = (ville, monde, k) => TRESORS[monde][(k + (DECALE[ville] ?? 0)) % TRESORS[monde].length].id;

/** Un tirage entre 0 et 1, toujours le même pour le même texte. */
function part(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Les endroits à fouiller de chaque pièce (pieces/plans.js ; le banc vérifie que ce sont bien les mêmes). */
export const ENDROITS = {
  sejour: ['vide-poche', 'meuble-tele', 'canape', 'cheminee'], cuisine: ['boite', 'frigo', 'buffet', 'panier'], garage: ['babyfoot', 'etabli', 'caisse', 'casier'],
  sala: ['canape', 'meuble-tele', 'hamac', 'surdo', 'glaciere'], washitsu: ['geta', 'table', 'tokonoma', 'tansu'], studio: ['bureau', 'borne', 'lit', 'etagere'],
};
export const PLAFOND = 2; // (points d'artefact par statistique, toutes maisons confondues)
/** Ce que cache un endroit ce jour-là : { type: 'pieces', n } ou { type: 'artefact', artefact }. */
export function contenu(lieu, endroit, jour) {
  const a = part(`${lieu}|${endroit}|${jour}`), b = part(`${jour}|${endroit}|${lieu}`); if (a < 0.07) return { type: 'artefact', artefact: ARTEFACTS[Math.floor(b * ARTEFACTS.length)] };
  return { type: 'pieces', n: a < 0.13 ? 60 : 5 * (1 + Math.floor(b * 5)) };
}
const faits = (p, jour) => (p.fouilles?.jour === jour ? p.fouilles.l : {});
/** Cet endroit a-t-il déjà été vidé aujourd'hui ? */
export const vide = (p, lieu, endroit, jour) => !!faits(p, jour)[lieu]?.includes(endroit);
/** Fouille un endroit : { p, trouve } ; null s'il est vide. */
export function fouiller(p, lieu, endroit, jour) {
  if (vide(p, lieu, endroit, jour)) return null; const l = faits(p, jour); let t = contenu(lieu, endroit, jour); const s = t.artefact?.stat, eu = p.maison?.[s] ?? 0;
  if (s && (eu >= PLAFOND || (p.stats[s] ?? 0) >= 12)) t = { type: 'pieces', n: 40 };
  const q = { ...p, fouilles: { jour, l: { ...l, [lieu]: [...(l[lieu] ?? []), endroit] } } };
  return { trouve: t, p: t.type === 'pieces' ? { ...q, pieces: q.pieces + t.n } : { ...q, stats: { ...q.stats, [s]: (q.stats[s] ?? 0) + 1 }, maison: { ...q.maison, [s]: eu + 1 } } };
}
/** A-t-on déjà ce trésor ? */
export const possede = (p, id) => !!p.tresors?.[id];
export const combien = (p, monde) => TRESORS[monde].filter((t) => possede(p, t.id)).length;
/** Prend un trésor : { p, trouve: { type: 'tresor', tresor, n, sur, prime } } ; null si on l'a déjà. prime : l'objet gagné avec le dernier du pays. */
export function prendre(p, id, jour) {
  const t = tresor(id); if (!t || possede(p, id)) return null; let q = { ...p, tresors: { ...p.tresors, [id]: jour } }; const n = combien(q, t.monde), sur = TRESORS[t.monde].length, o = n === sur ? prime(t.monde) : null;
  if (o && !q.objets.includes(o.id)) q = { ...q, objets: [...q.objets, o.id] }; return { p: q, trouve: { type: 'tresor', tresor: t, n, sur, prime: o } };
}
/** Ce qu'il reste dans une maison ({ id, plan, tresor }) : les endroits à fouiller, et le trésor s'il y est encore. */
export const reste = (p, lieu, jour) => ({ endroits: (ENDROITS[lieu.plan] ?? []).filter((e) => !vide(p, lieu.id, e, jour)), tresor: lieu.tresor && !possede(p, lieu.tresor) ? lieu.tresor : null });
