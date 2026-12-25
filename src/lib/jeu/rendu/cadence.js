// Une pose sur deux (25/12/2026, Bola : « même pour les autres téléphones, ceux où on n'a pas une grosse puissance de calcul »)
// Poser un corps (rendu/animateur.js) est ce que le jeu demande de plus cher au processeur, onze fois par image. Un joueur loin de la balle, et petit à
// l'écran, n'a pas besoin d'une pose neuve soixante fois par seconde. Il ne saute pas pour autant une image sur deux : il est montré un soixantième
// de seconde plus tard, tout entier (sa place, son cap, ses os), et l'image entre deux poses est le milieu des deux. Rien ne glisse, rien ne
// tremble : ses pieds restent plantés là où ils étaient, seulement une image après. Hors de l'image, une pose sur trois.
//
//   · Qui (demande) : personne qui touche la balle, l'attend, la suit de près, ou que tient un humain ; et seulement si ce que le milieu de deux
//     poses arrondit (l'accélération d'un pied qui court) reste sous un pixel ; davantage quand la machine peine (frugal.js).
//   · Le retard vient et s'en va en quelques images : un corps ne s'arrête ni ne saute quand il change de cadence.
//   · Les corps se relaient (rang) : d'une image à l'autre, le même travail.
//   · Le tampon du ralenti (match.js) enregistre ce que l'écran a montré : des poses et leurs milieux, sans à-coup non plus.
import { frugal } from './frugal.js';

/** Ce qu'on accepte d'arrondir (pixels de l'image dessinée), et jusqu'à une pose sur combien, selon ce que la machine peut calculer. */
export const CADENCE = { active: true, pixels: [0.8, 4, 8], pose: [2, 2, 2], dehors: 3, trou: 0.07, balle: [2.6, 1.8, 1.4], monte: 0.125, descend: 0.34 };
let image = 0, hauteur = 600;
/** À chaque image, avant de demander quoi que ce soit ; H : la hauteur de l'image dessinée (px). */
export const nouvelleImage = (H) => { image++; hauteur = H; };
/** Combien de pixels fait un mètre à z devant cette caméra. */
export const parMetre = (camera, z) => (camera.projectionMatrix.elements[5] * hauteur) / 2 / Math.max(0.3, z);

/** Une pose sur combien : v (m/s), geste (il fait autre chose que se déplacer), ppm (pixels par mètre, là où il est), dehors (hors de l'image). */
export function demande({ v, geste, ppm, dehors }, dt) {
  if (!CADENCE.active || !(dt > 0)) return 1;
  const f = frugal.niveau, max = dehors ? CADENCE.dehors : CADENCE.pose[f];
  // (l'accélération d'un pied, m/s² : à la course il s'arrête et repart à chaque pas ; arrêté, celle de ses mains)
  const a = geste ? 150 : 20 + 3.2 * v * v;
  for (let n = max; n > 1; n--) if (n * dt <= CADENCE.trou && (dehors || (a * n * n * dt * dt * ppm) / 8 <= CADENCE.pixels[f])) return n;
  return 1;
}

/** os : les os de ce corps (Bone) ; rang : son numéro. */
export function creerCadence(perso, os, rang = 0) {
  const { racine, corps } = perso, hanches = perso.os.hips, Q = [...os.map((o) => o.quaternion), corps.quaternion], P = [hanches.position, corps.position], N = Q.length * 4 + 6 + 3;
  let A = new Float64Array(N), B = new Float64Array(N), tA = 0, tB = 0, plein = 0; // (plein : combien de poses gardées, 0, 1 ou 2)
  let t = 0, retard = 0, pas = 1 / 60, du = 0, posee = false, pret = false, duTissu = 0;
  function garder() {
    const D = A; A = B; B = D; tA = tB; tB = t; if (plein < 2) plein++;
    let k = 0; for (let i = 0; i < Q.length; i++) { const q = Q[i]; D[k] = q._x; D[k + 1] = q._y; D[k + 2] = q._z; D[k + 3] = q._w; k += 4; }
    for (const p of P) { D[k] = p.x; D[k + 1] = p.y; D[k + 2] = p.z; k += 3; }
    D[k] = racine.position.x; D[k + 1] = racine.position.z; D[k + 2] = racine.rotation.y;
  }
  /** Les os, le corps et sa place à la part u de A à B. */
  function poser(u) {
    let k = 0; const m = 1 - u;
    for (let i = 0; i < Q.length; i++, k += 4) {
      let x = B[k], y = B[k + 1], z = B[k + 2], w = B[k + 3];
      if (u < 1) {
        const ax = A[k], ay = A[k + 1], az = A[k + 2], aw = A[k + 3];
        if (ax !== x || ay !== y || az !== z || aw !== w) {
          const s = ax * x + ay * y + az * z + aw * w < 0 ? -u : u; x = ax * m + x * s; y = ay * m + y * s; z = az * m + z * s; w = aw * m + w * s;
          const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); x *= l; y *= l; z *= l; w *= l;
        }
      }
      Q[i].set(x, y, z, w);
    }
    for (const p of P) { p.set(A[k] * m + B[k] * u, A[k + 1] * m + B[k + 1] * u, A[k + 2] * m + B[k + 2] * u); k += 3; }
    let d = B[k + 2] - A[k + 2]; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    racine.position.set(A[k] * m + B[k] * u, 0, A[k + 1] * m + B[k + 1] * u); racine.rotation.y = A[k + 2] + d * u;
  }
  return {
    perso, get retard() { return retard; }, get posee() { return posee; },
    /**
     * Ce corps doit-il être posé à cette image ? Rend le temps écoulé depuis sa dernière pose (s), ou −1 : rien à calculer. n : une pose sur combien
     * (demande) ; saut : il vient d'être placé ailleurs.
     */
    prevoir(dt, n, saut) {
      if (saut || !pret) { t += dt; retard = 0; plein = 0; posee = pret = true; const h = du + dt; du = 0; return h; }
      if (!(dt > 0)) { posee = false; return -1; } // (en pause, il est déjà posé)
      t += dt; du += dt; pas += (Math.min(dt, 0.1) - pas) * 0.1;
      const vise = n - 1; retard = retard < vise ? Math.min(vise, retard + CADENCE.monte * vise) : Math.max(vise, retard - CADENCE.descend);
      if (plein && n > 1 && t - retard * pas <= tB + 0.3 * pas && (image + rang) % n !== 0) { posee = false; return -1; }
      const h = du; du = 0; posee = true; return h;
    },
    /** Ses poses gardées ne valent plus rien (un corps refait). */
    oublier() { retard = 0; plein = 0; },
    /** Après la pose de tous (et leurs mains) : ce que l'écran montre de lui. dt : s ; net : son tissu se repose. */
    montrer(dt, net) {
      duTissu += dt;
      if (posee && (retard > 0 || plein)) { if (retard > 0) garder(); else plein = 0; }
      if (retard > 0 && plein) {
        if (!(dt > 0) && !posee) return;
        poser(plein < 2 || tB <= tA ? 1 : Math.min(1, Math.max(0, (t - retard * pas - tA) / (tB - tA))));
        perso.majTete?.();
      } else if (!posee) return;
      if ((posee || net) && perso.majTissu) { perso.majTissu(net ? 0 : duTissu); duTissu = 0; } else racine.updateMatrixWorld(true);
    },
  };
}
