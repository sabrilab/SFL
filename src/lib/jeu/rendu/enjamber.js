// Enjamber un joueur couché (23/12/2026, Bola : « une grosse passe globale de naturalité, d'humain ») : après un tacle ou une
// chute, les autres passent par-dessus lui. La simulation écarte ceux qui marchent (sim/contacts.js, pasCouches) ; ceux qui courent
// passaient au travers, un pied dans sa poitrine.
//
// Les corps couchés sont les capsules de leurs ombres (rendu/capsules.js), là où on les voit. Le pied d'un joueur debout
// (rendu/jambes.js) leur demande deux choses :
//   · dessus(x, z)   : à quelle hauteur passer ici ; le pied monte avant d'y être, et redescend après ;
//   · sortie(x, z, …): il allait se poser là, sur un corps : la place libre la plus proche, de préférence devant lui.
// Rien autour de lui (presque toujours) : pour(i) rend null, et la foulée ne change pas.
import { CORPS } from './capsules.js';

const PRES = 1.9;       // m : entre les deux bassins ; au-delà, aucun pied n'y va
const COUCHE = 0.62;    // m : le bassin sous cette hauteur
const BORD = 0.13;      // m : autour d'un membre, le pied monte déjà
const HAUT = 0.42;      // m : le plus haut qu'on enjambe
const MARGE = 0.1;      // m : du bord d'un membre au milieu du pied qui se pose (son tibia passe encore au-dessus)
const ECART = 0.42;     // m : de combien une pose se décale au plus
const PAS_ECART = 0.03, SENS = 16;

const part = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function creerEnjamber() {
  const n = CORPS.length;
  /** Les corps couchés de cette image : { i, x, z, c }, c : par capsule x0 y0 z0 r0 x1 y1 z1 r1. */
  const couches = [], reserve = [], zones = [];

  /** joueurs : ceux de la simulation (mode) ; vus : [{ perso }], dans le même ordre. À appeler avant de poser les corps. */
  function maj(vus, joueurs) {
    couches.length = 0;
    for (let i = 0; i < vus.length; i++) {
      const j = joueurs[i], v = vus[i];
      if (!v || j.absent || (j.mode !== 'sol' && j.mode !== 'releve')) continue;
      const { os } = v.perso, h = os.hips.matrixWorld.elements;
      if (h[13] > COUCHE) continue;
      const C = (reserve[i] ??= { i, x: 0, z: 0, c: new Float64Array(n * 8) });
      C.x = h[12]; C.z = h[14];
      for (let k = 0; k < n; k++) {
        const [de, a, r0, r1, plus] = CORPS[k], p = os[de].matrixWorld.elements, q = os[a].matrixWorld.elements, o = k * 8;
        C.c[o] = p[12]; C.c[o + 1] = p[13]; C.c[o + 2] = p[14]; C.c[o + 3] = r0;
        C.c[o + 4] = q[12] + (q[12] - p[12]) * plus; C.c[o + 5] = q[13] + (q[13] - p[13]) * plus; C.c[o + 6] = q[14] + (q[14] - p[14]) * plus; C.c[o + 7] = r1;
      }
      couches.push(C);
    }
  }

  // la capsule vue d'en haut, au plus près d'un point : à quelle distance de son bord, et la hauteur de son dessus
  let bord = 0, haut = 0;
  function lire(c, o, x, z) {
    const dx = c[o + 4] - c[o], dz = c[o + 6] - c[o + 2], L = dx * dx + dz * dz;
    const t = L > 1e-6 ? part(((x - c[o]) * dx + (z - c[o + 2]) * dz) / L) : c[o + 1] > c[o + 5] ? 0 : 1, r = c[o + 3] + (c[o + 7] - c[o + 3]) * t;
    bord = Math.hypot(x - c[o] - dx * t, z - c[o + 2] - dz * t) - r; haut = c[o + 1] + (c[o + 5] - c[o + 1]) * t + r;
  }

  const S = { x: 0, z: 0 };
  const creerZone = () => {
    const L = [];
    const libre = (x, z) => { for (const C of L) for (let k = 0; k < n; k++) { lire(C.c, k * 8, x, z); if (bord < MARGE) return false; } return true; };
    return {
      L,
      /** La hauteur (m) au-dessus de laquelle un pied passe en (x, z) sans toucher ; 0 : rien ici. */
      dessus(x, z) {
        let h = 0;
        for (const C of L) for (let k = 0; k < n; k++) {
          lire(C.c, k * 8, x, z); if (bord >= BORD) continue;
          const u = part(1 - bord / BORD); h = Math.max(h, Math.min(HAUT, haut) * u * u * (3 - 2 * u));
        }
        return h;
      },
      /** De combien décaler une pose prévue en (x, z), lui allant vers (ux, uz) : le plus court, devant de préférence. Le même objet à chaque appel. */
      sortie(x, z, ux, uz) {
        S.x = S.z = 0; if (libre(x, z)) return S;
        let mieux = Infinity;
        for (let q = 0; q < SENS; q++) {
          const a = (2 * Math.PI * q) / SENS, dx = ux * Math.cos(a) - uz * Math.sin(a), dz = uz * Math.cos(a) + ux * Math.sin(a), prix = 1.25 - 0.25 * Math.cos(a);
          for (let d = PAS_ECART; d <= ECART && d * prix < mieux; d += PAS_ECART) if (libre(x + dx * d, z + dz * d)) { mieux = d * prix; S.x = dx * d; S.z = dz * d; break; }
        }
        return S;
      },
    };
  };
  /** Ce que le joueur i, debout en (x, z), a sous les pieds ; null s'il n'y a personne au sol près de lui. */
  function pour(i, x, z) {
    if (!couches.length) return null;
    const Z = (zones[i] ??= creerZone()); Z.L.length = 0;
    for (const C of couches) if (C.i !== i && Math.hypot(C.x - x, C.z - z) < PRES) Z.L.push(C);
    return Z.L.length ? Z : null;
  }
  return { maj, pour };
}
