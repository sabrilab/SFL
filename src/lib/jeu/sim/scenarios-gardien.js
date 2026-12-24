// Les scènes du gardien (23/12, Bola : « on fait une grosse passe sur le gardien ») : des placements et des frappes au pas près, pour
// le filmer de près et le mesurer (tools/jeu-banc-gardien.ts). Même contrat que sim/scenarios.js, qui les ajoute aux siennes. Le gardien
// est celui des Blancs (n° 5, but en z = −15) ; le tireur, le Noir n° 4.
import { cos, sin } from './maths.js';

const int = (dx, dz, allure, sprint = 0, extra = {}) => ({ dx, dz, allure, sprint, ...extra });
function poser(j, x, z, cap, vx = 0, vz = 0) { j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = vx; j.v.z = vz; }

/** Une frappe : le tireur en (x, z), la visée (vx de −1 à 1 : d'un poteau à l'autre ; vy : la hauteur, m), la force p ; il part de `av` s. */
export const tirDe = (balleA, { x, z, vx, vy, p = 0.42, type = 'frappe', gx = 0, gz = -14.1, av = 0.45, graine = 7 }) => ({
  graine, presents: [4, 5], pas: 420,
  creer(M) {
    M.humains = [true, false]; M.controleFixe = [4, null];
    poser(M.joueurs[4], x, z, Math.PI);
    balleA(M, x + 0.08, z - 0.6, 0, 0, 4);
    poser(M.joueurs[5], gx, gz, 0);
    let n = 0;
    return { entrees() { n++; return [int(0, 0, 0, 0, { action: n === Math.round(av * 120) ? { type, p, x: vx, y: vy } : null }), null]; } };
  },
});

/** (24/12) Un humain file seul au but et frappe d'un appui de h s quand la balle est à D m de la ligne ; le jeu choisit le geste (tir-choix.js). */
export const seulVers = (balleA, { x, z, D, h = 0.1, graine }) => ({
  graine, presents: [4, 5], pas: 520,
  creer(M) {
    M.humains = [true, false]; M.aides = [1, 0]; M.controleFixe = [4, null];
    const c = Math.atan2(-x, -15 - z), ux = sin(c), uz = cos(c), b = M.balle;
    poser(M.joueurs[4], x, z, c, ux * 5, uz * 5); balleA(M, x + ux * 0.5, z + uz * 0.5, ux * 5, uz * 5, 4); poser(M.joueurs[5], 0.15 * x, -14.4, 0);
    let t0 = null;
    return {
      entrees(m) {
        const part = t0 == null && b.p.z < -15 + D; if (part) t0 = m.t;
        const p = t0 == null ? 0 : m.t - t0, va = t0 == null || p < 0.5;
        return [int(va ? ux : 0, va ? uz : 0, va ? 1 : 0, 0, { action: part ? { type: 'frappe', charge: true, humain: true, x: 1.15 * ux } : null, viseX: 1.15 * ux, tenir: t0 != null && p < h, puissance: Math.min(1, Math.min(p, h) / 0.9), bref: h < 0.15, stickHumain: 1 }), null];
      },
    };
  },
});

export const scenesGardien = (balleA) => ({
  // (24/12) seul face à lui : par-dessus lui étalé (il se relève et court), par-dessus lui debout (il recule et la cueille), de trois mètres (il s'étale) ; et
  // un porteur qui lui tourne le dos
  gPique: seulVers(balleA, { x: 1.2, z: -5.4, D: 5.5, graine: 2 }),
  gRecul: seulVers(balleA, { x: 1.4, z: -5, D: 5.5, graine: 1 }),
  gBarrage: seulVers(balleA, { x: -1, z: -4, D: 6.6, graine: 3 }),
  gDos: {
    graine: 7, presents: [4, 5], pas: 480,
    creer(M) {
      M.humains = [true, false]; M.aides = [1, 0]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 0.4, -11.4, 0); balleA(M, 0.4, -10.98, 0, 0, 4); poser(M.joueurs[5], 0.2, -13.6, 0);
      return { entrees: () => [int(0, 0, 0), null] };
    },
  },
  gHaut: tirDe(balleA, { x: 0.3, z: -3.4, vx: 0.86, vy: 1.35, p: 0.46 }),
  gBas: tirDe(balleA, { x: 0.2, z: -4.4, vx: -0.8, vy: 0.2, p: 0.36 }),
  gFace: tirDe(balleA, { x: 0.4, z: -4.6, vx: 0.08, vy: 1.05, p: 0.45 }),
  gRas: tirDe(balleA, { x: -0.6, z: -4.4, vx: 0.05, vy: 0.12, p: 0.3 }),
  gReflexe: tirDe(balleA, { x: 0.9, z: -9.2, vx: -0.45, vy: 0.55, p: 0.5 }),
  gMilieu: tirDe(balleA, { x: 0.6, z: -5.4, vx: 0.55, vy: 0.9, p: 0.42 }),
  gLucarne: tirDe(balleA, { x: 0.2, z: -2.6, vx: -0.25, vy: 1.85, p: 0.46 }),
  // le jeu approche puis passe d'un côté à l'autre : son placement, ses pas, son regard
  gPlacement: {
    graine: 11, presents: [4, 5, 8], pas: 960,
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], -5.5, 2.5, Math.PI, 0, -2);
      balleA(M, -5.45, 1.9, 0, -2.4, 4);
      poser(M.joueurs[8], 0, -9.5, 0); poser(M.joueurs[5], 0, -14.2, 0);
      const t0 = M.t;
      return {
        entrees(m) {
          const t = m.t - t0;
          if (t < 1.6) return [int(0.15, -1, 0.8), null];
          if (t < 4.2) return [int(1, -0.12, 0.85), null];
          if (t < 5) return [int(0.3, -1, 0.8), null];
          if (t < 6.6) return [int(-1, 0.05, 0.9), null];
          return [int(0, 0, 0), null];
        },
      };
    },
  },
  // seul face à lui : le porteur vient de 10 m et frappe à 4,5 m
  gDuel: {
    graine: 23, presents: [4, 5], pas: 480,
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], 1.6, -4.6, Math.PI, 0, -4.4);
      balleA(M, 1.6, -5.3, 0, -5, 4);
      poser(M.joueurs[5], 0.2, -14, 0);
      let fait = false;
      return {
        entrees(m) {
          const j = m.joueurs[4], act = !fait && j.p.z < -9.4 ? { type: 'frappe', p: 0.32, x: -0.7, y: 0.3 } : null;
          if (act) fait = true;
          return [int(-0.18, -1, fait ? 0 : 0.85, 0, { action: act }), null];
        },
      };
    },
  },
  // un centre en cloche dans ses cinq mètres
  gCentre: {
    graine: 31, presents: [1, 4, 5, 8], pas: 420,
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[1], -7.5, -8.5, Math.PI / 2); poser(M.joueurs[4], 2.6, -9.2, Math.PI); poser(M.joueurs[8], 1.8, -10, 0); poser(M.joueurs[5], -0.3, -14.2, 0);
      balleA(M, -7, -9, 0, 0, null);
      const b = M.balle; b.dernier = 1; b.p.y = 0.2; b.v.x = 6.3; b.v.y = 6.7; b.v.z = -3.9; b.w.x = b.w.y = b.w.z = 0;
      return { entrees: () => [int(0, 0, 0), null] };
    },
  },
  // une frappe repoussée, et la reprise juste derrière
  gDouble: {
    graine: 41, presents: [3, 4, 5], pas: 540,
    creer(M) {
      M.humains = [true, false]; M.controleFixe = [4, null];
      poser(M.joueurs[4], -0.6, -4, Math.PI); balleA(M, -0.52, -4.6, 0, 0, 4);
      poser(M.joueurs[3], 3, -9, Math.PI); poser(M.joueurs[5], 0, -14.1, 0);
      let n = 0, t2 = null;
      return {
        entrees(m) {
          n++;
          const b = m.balle, act = n === 54 ? { type: 'frappe', p: 0.62, x: 0.62, y: 0.7 } : null;
          if (t2 == null && n > 60 && b.dernier === 5 && b.garde == null) t2 = n + 72;
          if (t2 === n && b.garde == null) { // (le rebond est repris par une balle neuve, de 7 m, de l'autre côté)
            b.p.x = 0.4; b.p.y = 0.11; b.p.z = -8; const a = 0.24; b.v.x = -17 * sin(a); b.v.z = -17 * cos(a); b.v.y = 1.6; b.w.x = b.w.y = b.w.z = 0;
            b.dernier = 4; b.dernierT = m.t; b.possesseur = null; b.recepteur = null; b.tir = { e: 0, t0: m.t, j: 4 };
          }
          return [int(0, 0, 0, 0, { action: act }), null];
        },
      };
    },
  },
});
