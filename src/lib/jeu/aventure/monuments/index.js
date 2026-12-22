// Les lieux connus d'une ville, bâtis d'après leur vraie façade (22/12/2026, Bola : « Je veux vraiment que tu me la
// cartographies […] des endroits qui sont connus […] tu regardes la gueule du bâtiment, les façades »).
//
// Un lieu ({ id, nom, centre, remplace, marches, murs, plat, batir(M) }, roubaix/…) prend la place des bâtiments de la carte
// qu'il recouvre : leur contour continue d'arrêter le joueur et la balle (geo.js, creerSolide), mais ce ne sont plus leurs
// façades ordinaires qu'on coud (facades.js). Le maçon (macon.js) le monte en quatre lots, du plus gros au plus fin, et on
// ne dessine les plus fins que de près.
import * as THREE from 'three';
import { GENRE, VILLES, dansVille, dedans } from '../geo.js';
import { eclairer } from '../lumiere.js';
import { respirer } from '../matieres.js';
import { Macon } from './macon.js';
import { matiereMonuments } from './matiere.js';
import gare from './roubaix/gare.js';
import mairie from './roubaix/mairie.js';
import motteBossut from './roubaix/motte-bossut.js';
import saintMartin from './roubaix/saint-martin.js';
import condition from './roubaix/condition.js';
import piscine from './roubaix/piscine.js';

/** Les lieux de chaque ville, dans son repère (x à l'est, z au sud, en mètres). */
export const MONUMENTS = { roubaix: [mairie, gare, motteBossut, saintMartin, condition, piscine] };
const PORTEE = [Infinity, 210, 85, 140]; // m : jusqu'où chaque lot se voit

/** Un lieu garde le repère où on l'a relevé (VILLES.releve), même quand la carte de sa ville s'agrandit : de combien le décaler. */
const decalage = (nom) => { const o = VILLES[nom]?.releve; return o ? dansVille(nom, o.lat, o.lon) : { x: 0, z: 0 }; };
const deplacer = (m, { x, z }) => { const d = ([a, b]) => [a + x, b + z]; return { ...m, d: { x, z }, centre: d(m.centre), remplace: (m.remplace ?? []).map(d), murs: (m.murs ?? []).map((q) => ({ ...q, p: q.p.map(d) })), marches: [m.marches ?? []].flat().map((e) => ({ ...e, A: d(e.A), B: d(e.B) })) }; };

/** Réserve la place des lieux connus : leurs bâtiments sont marqués (b.monument), leurs perrons deviennent des marches. autour : { x, z, r }, seulement ce coin-là. */
export function reserver(nom, donnees, autour = null) {
  const L = (MONUMENTS[nom] ?? []).map((m) => deplacer(m, decalage(nom))).filter((m) => !autour || Math.hypot(m.centre[0] - autour.x, m.centre[1] - autour.z) < autour.r + (m.portee ?? 40));
  for (const m of L) {
    for (const [x, z] of m.remplace) for (const b of donnees.bats) if (!b.monument && dedans(x, z, b.p)) { b.monument = m.id; b.genre = m.plat ? GENRE.PLAT : GENRE.EGLISE; if (m.h) b.h = m.h; }
    const dur = (p, h, plat = false) => donnees.bats.push({ p: Float32Array.from(p.flat()), h, genre: plat ? GENRE.PLAT : GENRE.EGLISE, mur: 0, toit: 0, etages: 1, alea: 0, monument: m.id });
    for (const q of m.murs) dur(q.p, q.h, q.plat);
    // un perron : des marches de A à B (A à gauche vu de la rue), la plus basse devant ; on les monte, la balle aussi
    for (const e of m.marches) { const l = Math.hypot(e.B[0] - e.A[0], e.B[1] - e.A[1]), u = [(e.B[0] - e.A[0]) / l, (e.B[1] - e.A[1]) / l], n = [-u[1], u[0]]; for (let i = 0; i < e.n; i++) { const d = e.palier + (e.n - i) * e.pas; dur([e.A, e.B, [e.B[0] + n[0] * d, e.B[1] + n[1] * d], [e.A[0] + n[0] * d, e.A[1] + n[1] * d]], (e.haut * (i + 1)) / e.n); } }
  }
  return L;
}

/** Bâtit les lieux L (reserver). Rend { groupe, geos : leur masse (les ombres), maj(x, z, bas), liberer }. */
export async function monter(L, { U, monde, fin = false }) {
  const groupe = new THREE.Group(), geos = [], lieux = []; groupe.name = 'monuments'; if (!L.length) return { groupe, geos, lieux, maj() {}, liberer() {} };
  const o = { recul: 0.7, ombrage: 0.3, mur: true }, plein = eclairer(matiereMonuments(monde), U, o), voile = eclairer(matiereMonuments(monde, true), U, o);
  for (const m of L) {
    const M = new Macon(m.centre[0] - m.d.x, m.centre[1] - m.d.z); m.batir(M); const lots = M.geometries().map((g, i) => {
      if (!g) return null; g.translate(m.d.x, 0, m.d.z); g.computeBoundingBox(); const q = new THREE.Mesh(g, i === 3 ? voile : plein); q.castShadow = i === 0 || (fin && i === 1); q.receiveShadow = true; q.matrixAutoUpdate = false; q.name = `${m.id}-${i}`; if (i < 2) q.layers.enable(1); if (i === 3) q.renderOrder = 2; groupe.add(q); return q;
    });
    if (lots[0]) geos.push(lots[0].geometry); const b = new THREE.Box3(); for (const q of lots) if (q) b.union(q.geometry.boundingBox); lieux.push({ m, lots, b }); await respirer();
  }
  return {
    groupe, geos, lieux,
    maj(x, z, bas) { for (const { lots, b } of lieux) { const d = Math.hypot(Math.max(b.min.x - x, 0, x - b.max.x), Math.max(b.min.z - z, 0, z - b.max.z)); lots.forEach((q, i) => { if (q) q.visible = d < PORTEE[i] * (fin ? 1.5 : 1) && (bas || i === 0); }); } },
    liberer() { plein.dispose(); voile.dispose(); },
  };
}
