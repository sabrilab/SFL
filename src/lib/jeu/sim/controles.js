// Les contrôles de balle au pied, dessinés à la main (22/12, Sabri : « atteindre un niveau FIFA », « une grosse compréhension du
// ballon, et de l'impact que chaque pied a sur le ballon », « pas un bug de physique bizarre »). Avant, un contrôle jouait un clip :
// le joueur se tournait à 90° de la balle, les bras en l'air, planté une demi-seconde, et la balle s'arrêtait net ; en course, rien :
// elle changeait de direction toute seule contre une jambe qui courait. Mesuré : 53 contrôles au pied par match, plus de la moitié
// sans aucun geste, et 4 sur 10 où il doit se retourner avec la balle.
//
// Ici, un contrôle est le pas d'après, comme un coup de pied (sim/frappes.js) : pendant que la balle arrive, on cherche avec quel
// pied, quelle surface et dans combien de temps la prendre (choisirPrise), pour que :
//   · la balle soit à sa place devant lui au contact, en changeant son allure de ce qu'un corps peut changer en ce temps-là ;
//   · l'autre pied porte, posé juste avant, dans la foulée en cours ;
//   · la surface soit du bon côté de la balle : ce que la balle doit changer de vitesse (« l'impulsion ») dit où est le pied.
//     L'intérieur pousse vers l'autre jambe, l'extérieur vers son côté, le dessus vers l'avant, la semelle freine tout ;
//   · le corps soit déjà ouvert vers la sortie (le stick). Pour repartir dans le dos, il se met de profil, laisse la balle passer
//     devant lui et la freine de son pied le plus loin : il se retourne avec elle, il ne l'arrête pas pour se retourner après.
// Le corps suit un trajet écrit (tracerPrise, même forme que les dribbles et les frappes), recalé en route sur la balle, qui roule
// toujours librement (recalerPrise). Au contact, la balle ne s'arrête pas net : le pied recule avec elle (« tient » s), elle
// s'amortit, puis part vers le stick tel qu'il est à cet instant ; le reste du trajet est récrit vers lui (suitePrise).
// Le rendu dessine les jambes, le buste et les bras sur la même horloge (rendu/figures.js, rendu/controles.js).
//
//   surface   celle du pied (rendu/jambes.js) ; pousse : [de, à] où ce pied peut pousser la balle, vu du corps (degrés ; 0 devant lui,
//             + vers son autre jambe) ; bien : la plage confortable
//   ici       [x, z] la balle au contact, vue du corps (m ; x vers ce pied) ; jeu : [x, z derrière, z devant] ce qu'on accepte autour
//   tient     combien de temps le pied accompagne la balle (s) ; cout : la surface qu'on choisit moins volontiers
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { CORPS, JEU, PAS } from './constantes.js';
import { balleApres, hauteurApres } from './ballon.js';
import { APPUIS, cadence, clamp, enrouler } from './corps.js';
import { auPlan, corriger } from './figures.js';
import { appuiFoulee, phasePied } from './foulee.js';
import { appuiPour } from './frappes.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

export const PRISES = {
  // l'intérieur du pied, la hanche ouverte : la prise de tous les jours
  interieur: { surface: 'interieur', pousse: [8, 95], bien: [26, 84], ici: [0.12, 0.33], jeu: [0.17, 0.19, 0.1], tient: 0.075, cout: 0 },
  // l'extérieur : elle file de son côté, il part avec elle
  exterieur: { surface: 'exterieur', pousse: [-118, -33], bien: [-106, -48], ici: [0.2, 0.31], jeu: [0.13, 0.15, 0.1], tient: 0.055, cout: 0.4 },
  // le dessus : dans la course, elle vient de derrière ou de côté, il la pousse devant lui
  dessus: { surface: 'avant', pousse: [-62, 16], bien: [-46, 8], ici: [0.09, 0.45], jeu: [0.12, 0.12, 0.12], tient: 0.025, cout: 0.25 },
  // la semelle, dessus : elle meurt là, ou elle roule sous le pied pendant qu'il se retourne (le futsal)
  semelle: { surface: 'semelle', pousse: null, bien: null, ici: [0.1, 0.33], jeu: [0.13, 0.11, 0.07], tient: 0.15, cout: 0.95 },
};

/** Au plus tôt (s, arrêté puis lancé), au plus tard, et à partir de quand le geste part. */
const TEMPS = { arret: 0.18, lance: 0.13, tard: 0.44, part: 0.33 };
/** Ce que le corps peut changer d'allure avant le contact (m/s² : pour accélérer, pour freiner ou tourner). */
const POUSSEE = [10, 14];
/** Ce qu'il tourne avant le contact (rad par s, plus un rien d'avance). */
const TOURNE = [5.2, 0.28];
/** Combien de temps le trajet est écrit après le contact (s) : assez pour savoir où il rejouera la balle. */
const ECRIT = 0.62;

const B = { x: 0, z: 0 }, B2 = { x: 0, z: 0 };
const neuf = () => ({ type: '', pied: 0, c: 1, T: 0, hc: 0, qx: 0, qz: 0, bx: 0, bz: 0, tp: 0, garde: false, ox: 0, oz: 0, v1x: 0, v1z: 0, vr: 0, lance: false, cout: Infinity });
const mieux = neuf();
const NOMS = Object.keys(PRISES);
/** La fiche d'une prise, au sol ou en l'air (aeriens.js y ajoute les siennes). */
export const FICHES = { ...PRISES };

/** Le pied cède à l'impact : la part de la vitesse d'arrivée que la balle garde contre lui, avant de s'amortir (sauf si sa fiche en dit une autre). */
export const MOU = 0.45;
/**
 * (30/12) De combien une balle amortie s'enfonce avec le pied : la part de sa durée de tenue déjà parcourue, à s (0 à 1) de l'amorti, de ce
 * qu'elle garde de sa vitesse d'arrivée (l'intégrale de 1 - k, k = s²(3 - 2s) : gestes.js, pasPrise). À la fin : la moitié.
 */
export const enfonce = (s) => s - s * s * s + 0.5 * s * s * s * s;

/** La place qu'il faut entre la jambe d'appui et la balle qui passe (m, d'un centre à l'autre). */
const LARGE = 0.235;
/** Autour de sa place sous le corps, où il peut poser l'appui : là, en retrait, plus écarté, les deux. */
const AUTOUR = [[0, 0], [0, -0.1], [-0.1, 0], [-0.09, -0.12], [0.02, -0.19]];
const J0 = { x: 0, z: 0, cout: 0 };
/** Du point (x, z) au trajet qui part de q dans la direction d, long de l : la distance (m). */
function ecartDe(x, z, qx, qz, dx, dz, l) { const a = x - qx, b = z - qz, t = clamp(a * dx + b * dz, 0, l), u = a - dx * t, v = b - dz * t; return Math.sqrt(u * u + v * v); }
/**
 * Où poser la jambe d'appui pour que la balle passe, en arrivant comme en repartant (repère du geste) : autour de (ox, oz), le plus près.
 * i, li : d'où elle vient (vers l'arrière de son trajet), sur quelle longueur ; e, le : de combien elle s'enfonce avec le pied qui cède
 * (30/12 : jusqu'à 17 cm vers lui sur une passe tendue, droit dans la jambe d'appui) ; d, lo : où elle part, de là. fixe : ce pied est déjà posé.
 */
function placeAppui(ox, oz, qx, qz, ix, iz, li, ex, ez, le, dx, dz, lo, fixe) {
  J0.cout = Infinity; const qx2 = qx + ex * le, qz2 = qz + ez * le;
  for (let k = 0; k < AUTOUR.length; k++) {
    const a = AUTOUR[k], x = ox + a[0], z = oz + a[1];
    const p = Math.max(0, LARGE - Math.min(ecartDe(x, z, qx, qz, ix, iz, li), ecartDe(x, z, qx, qz, ex, ez, le), ecartDe(x, z, qx2, qz2, dx, dz, lo)));
    const cout = (p * p) / 0.0049 + (k ? 12 * (a[0] * a[0] + a[1] * a[1]) + (fixe ? 0.35 : 0) : 0);
    if (cout < J0.cout) { J0.cout = cout; J0.x = x; J0.z = z; }
  }
  return J0;
}

/**
 * La meilleure façon de prendre au pied la balle qui arrive : quelle surface de quel pied, dans combien de temps (T), le cap du corps
 * au contact (hc), où sera la balle vue du corps (qx, qz). V : ce qu'il veut en faire { stop, h (cap de sortie), v (allure voulue) } ;
 * gene : { p (0 à 1, un adversaire sur lui), x, z (vers où il est) } ; gout : son envie de semelle. Null si aucune ne tient.
 */
export function choisirPrise(j, b, V, gene = null, gout = 0) {
  const s0 = hypot(j.v.x, j.v.z), lance = s0 > 1.2, marche = s0 > 0.45, hv = s0 > 0.4 ? atan2(j.v.x, j.v.z) : j.cap;
  const cad = cadence(s0, true), app = appuiFoulee(s0), sx = V.stop ? 0 : sin(V.h), sz = V.stop ? 0 : cos(V.h);
  mieux.cout = Infinity;
  for (let T = lance ? TEMPS.lance : TEMPS.arret; T <= TEMPS.tard; T += 3 * PAS) {
    if (hauteurApres(b, T) > 0.33) continue;
    balleApres(b, T, B); balleApres(b, T + 0.02, B2);
    const ix = (B2.x - B.x) / 0.02, iz = (B2.z - B.z) / 0.02; // la balle, juste avant
    // ce qu'il aimerait déjà faire au contact : aller vers sa sortie (ou s'arrêter), autant qu'un corps le peut d'ici là
    const wx = V.stop ? 0 : sx * V.v, wz = V.stop ? 0 : sz * V.v, dx = wx - j.v.x, dz = wz - j.v.z, dL = hypot(dx, dz);
    const freine = dx * j.v.x + dz * j.v.z < 0, A = POUSSEE[freine ? 1 : 0], k0 = dL > 1e-6 ? Math.min(1, (0.72 * A * T) / dL) : 0;
    const dvx = j.v.x + dx * k0, dvz = j.v.z + dz * k0;
    const rx = B.x - j.p.x - 0.5 * (j.v.x + dvx) * T, rz = B.z - j.p.z - 0.5 * (j.v.z + dvz) * T;
    if (hypot(rx, rz) > 1.4) continue;
    // l'impulsion : ce qui sort moins ce qui arrive
    const su = dvx * sx + dvz * sz, vs = V.stop ? 0 : clamp(su + 1.2, 1.6, 7.6);
    const Jx = (V.stop ? 0.5 * dvx : sx * vs) - ix, Jz = (V.stop ? 0.5 * dvz : sz * vs) - iz, jn = hypot(Jx, Jz), aJ = jn > 0.05 ? atan2(Jx, Jz) : j.cap;
    const vr = hypot(ix - dvx, iz - dvz); // (vue du corps : la vitesse à amortir)
    const tour = TOURNE[0] * T + TOURNE[1], face = enrouler((V.stop ? (hypot(ix, iz) > 1 ? atan2(-ix, -iz) : j.cap) : V.h) - j.cap);
    // (à peine de quoi la changer de direction : n'importe quelle surface fait l'affaire)
    const large = 70 * clamp(1 - jn / 2.5, 0, 1), poids = clamp(jn / 3, 0.15, 1), lim = 0.5 * A * T * T + 0.05;
    for (let p = 0; p < 2; p++) {
      const c = p === 0 ? 1 : -1, xO = phasePied(j.phase, 1 - p), xS = phasePied(j.phase, p);
      for (let n = 0; n < 4; n++) {
        const F = PRISES[NOMS[n]], semelle = n === 3;
        // (la semelle : une balle qui roule, au pas ; le dessus : pour l'accompagner, pas pour l'arrêter)
        if (semelle && (hauteurApres(b, T) > 0.16 || s0 > 3.6 || vr > 12)) continue;
        let kT = F.cout + 2.4 * T + (n === 2 ? 0.05 * jn * jn : 0) + (semelle ? (V.stop ? -0.4 : 0) - gout + 0.05 * s0 * s0 + 0.12 * Math.max(0, vr - 8) : 0);
        let dernier = 99;
        for (let q = 0; q < 3; q++) {
          // le cap au contact : le plus tourné vers la sortie qu'il puisse, à moitié, ou le sien ; ramené là où cette surface pousse la balle
          const h0 = j.cap + (q === 0 ? clamp(face, -0.9 * tour, 0.9 * tour) : q === 1 ? 0 : clamp(face, -0.5 * tour, 0.5 * tour));
          let hc = h0, a = 0;
          if (F.pousse) {
            a = (-c * enrouler(aJ - h0)) / DEG;
            const lo = F.pousse[0] - large, hi = F.pousse[1] + large;
            if (a < lo || a > hi) a = Math.abs(enrouler((a - lo) * DEG)) < Math.abs(enrouler((a - hi) * DEG)) ? lo : hi;
            hc = enrouler(aJ + c * a * DEG);
          }
          if (Math.abs(enrouler(hc - dernier)) < 0.05) continue;
          dernier = hc;
          const rot = Math.abs(enrouler(hc - j.cap));
          if (rot > tour) continue;
          const sh = sin(hc), ch = cos(hc), x = c * (rx * ch - rz * sh), z = rx * sh + rz * ch;
          const loin = F.ici[1] + F.jeu[2] * (0.35 + 0.65 * clamp((s0 - 0.6) / 2.4, 0, 1));
          const qx = clamp(x, F.ici[0] - F.jeu[0], F.ici[0] + F.jeu[0]), qz = clamp(z, F.ici[1] - F.jeu[1], loin), ex = x - qx, ez = z - qz, e = hypot(ex, ez);
          if (e > lim) continue;
          // l'allure qu'il aura au contact pour y être pile
          const gx = (2 * c * ex) / T, gz = (2 * ez) / T, v1x = dvx + gx * ch + gz * sh, v1z = dvz - gx * sh + gz * ch;
          const av = v1x * sh + v1z * ch, co = Math.abs(v1x * ch - v1z * sh), dv0 = hypot(v1x - j.v.x, v1z - j.v.z);
          let k = kT + 1.1 * (e / lim) * (e / lim) + 0.75 * (rot / tour) * (rot / tour) + 0.5 * (dv0 / (A * T)) * (dv0 / (A * T));
          const recule = Math.max(0, -av - 0.7), derive = Math.max(0, co - 1.4 - 0.45 * Math.max(0, av)), trop = Math.max(0, hypot(v1x, v1z) - 7.8);
          k += 0.7 * recule * recule + 0.4 * derive * derive + 2 * trop * trop;
          // il finira de se tourner après
          if (!V.stop) { const reste = Math.abs(enrouler(V.h - hc)), eff = Math.max(0, hypot(wx - v1x, wz - v1z) - 2); k += 0.3 * reste * reste + 0.04 * eff * eff; }
          if (F.bien) { const d = Math.max(0, F.bien[0] - a, a - F.bien[1]) / 20; k += 0.4 * poids * d * d; }
          const ux = (qx - F.ici[0]) / F.jeu[0], uz = (qz - F.ici[1]) / (qz > F.ici[1] ? F.jeu[2] : F.jeu[1]);
          k += 0.16 * ux * ux + 0.16 * uz * uz;
          // (un adversaire sur lui : la balle de l'autre côté du corps)
          if (gene && gene.p > 0) { const ox = c * qx * ch + qz * sh, oz = -c * qx * sh + qz * ch; k += 0.9 * gene.p * Math.max(0, (ox * gene.x + oz * gene.z) / 0.35); }
          let tp = T - 0.11, garde = true;
          if (marche) {
            const v2 = 0.5 * (s0 + hypot(v1x, v1z)), av0 = Math.min(0.15, 0.1 * s0) - (s0 * xO) / cad; // (le pied qui porte, comme pour une passe : frappes.js)
            const fx = av0 * sin(hv) - c * 0.04 * cos(j.cap), fz = av0 * cos(hv) + c * 0.04 * sin(j.cap), bx = 0.5 * (j.v.x + v1x) * T, bz = 0.5 * (j.v.z + v1z) * T;
            const S = appuiPour(xO, cad, app, v2, T, hypot(fx - bx + c * 0.09 * ch, fz - bz - c * 0.09 * sh));
            tp = S.tp; garde = S.garde; k += 0.4 * S.cout;
            // (la jambe qui va à la balle doit avoir quitté le sol)
            const quitte = xS < app ? (app - xS) / cad : xS > 0.88 ? (1 - xS + 0.12) / cad : 0;
            k += 7 * Math.max(0, quitte + 0.08 - T);
          }
          if (k >= mieux.cout) continue;
          // la jambe d'appui, hors du chemin de la balle (celui par où elle arrive, celui par où elle repart) ; et la balle ne lui repasse
          // pas à travers le corps
          const v1c = c * (v1x * ch - v1z * sh), vb = hypot(ix, iz) || 1e-6, dcx = V.stop ? 0 : c * (sx * ch - sz * sh), dcz = V.stop ? 0 : sx * sh + sz * ch;
          const en = 0.5 * MOU * F.tient, ecx = -en * c * (Jx * ch - Jz * sh), ecz = -en * (Jx * sh + Jz * ch), el = hypot(ecx, ecz), px = qx + ecx, pz = qz + ecz; // (le pied cède : enfonce)
          const O = placeAppui(-0.1 - v1c * 0.04, clamp(0.1 + 0.05 * hypot(v1x, v1z) - av * (garde ? T : T - tp) * 0.85, -0.24, 0.12), qx, qz, (-c * (ix * ch - iz * sh)) / vb, -(ix * sh + iz * ch) / vb, Math.min(1.2, vb * (garde ? T : T - tp)), el > 1e-6 ? ecx / el : 0, el > 1e-6 ? ecz / el : 0, el, dcx, dcz, vs * 0.24, garde && T < 0.27);
          k += Math.min(4, O.cout);
          if (!V.stop) { const aw = -(px * dcx + pz * dcz); if (aw > 0) { const dd = Math.sqrt(Math.max(0, px * px + pz * pz - aw * aw)), tr = Math.max(0, 0.27 - dd) / 0.27; k += 2.2 * tr * tr; } }
          // (30/12) … ni avant qu'il la touche : elle arrivait dans son dos, lui passait sous le corps, à travers le pied qui devait la prendre
          const wrx = c * ((ix - v1x) * ch - (iz - v1z) * sh), wrz = (ix - v1x) * sh + (iz - v1z) * ch, us = clamp((qx * wrx + qz * wrz) / (wrx * wrx + wrz * wrz + 1e-6), 0, Math.min(T, 0.28)), da = Math.max(0, 0.27 - hypot(qx - wrx * us, qz - wrz * us)) / 0.27;
          if (us > 0) k += 2.2 * da * da;
          if (k >= mieux.cout) continue;
          mieux.ox = O.x; mieux.oz = O.z;
          mieux.cout = k; mieux.type = NOMS[n]; mieux.pied = p; mieux.c = c; mieux.T = T; mieux.hc = hc; mieux.qx = qx; mieux.qz = qz; mieux.bx = B.x; mieux.bz = B.z;
          mieux.tp = tp; mieux.garde = garde; mieux.v1x = v1x; mieux.v1z = v1z; mieux.lance = lance; mieux.vr = vr;
        }
      }
    }
  }
  return mieux.cout < Infinity ? mieux : null;
}

export { POUSSEE, TOURNE };

/** De 0 à 1 : une poussée franche, aux bouts arrondis (moins d'à-coup qu'un départ tout doux : la force d'un corps, pas d'un ressort). */
const rampe = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.25 ? (u * u) / 0.375 : u > 0.75 ? 1 - ((1 - u) * (1 - u)) / 0.375 : (u - 0.125) / 0.75);
const e0 = { x: 0, z: 0, cap: 0 }, e1 = { x: 0, z: 0, cap: 0 };
/** Du monde au repère du geste (x vers le pied qui la prend, z devant, au cap h). */
function vers(c, h, x, z, out) { const s = sin(h), k = cos(h); out.x = c * (k * x - s * z); out.z = s * x + k * z; return out; }

/** Combien de temps il lui faut encore après le contact, selon ce qu'il lui reste à tourner (rad). */
const apresPour = (stop, reste, tient) => (stop ? 0.2 : clamp(0.13 + 0.14 * Math.abs(reste), 0.13, 0.4)) + tient;

/**
 * Le trajet du corps d'une prise choisie : les données du geste (D : { F, c, x0, z0, h0, plan… }, comme un dribble ou une frappe), sans
 * encore de fiche (F). D.reste : ce qu'il lui restera à tourner après le contact. C.pose (0 à 1) : la part de son allure qu'il a encore
 * au contact ; à moins de 1, il fait son petit pas avant et la reçoit presque immobile (une balle en l'air, sim/aeriens.js).
 */
export function trajetPrise(j, C, V) {
  const { T, c, hc } = C, n = Math.round((T + ECRIT) / PAS), nT = Math.round(T / PAS);
  const D = { F: null, nom: C.type, ctl: true, type: C.type, pied: C.pied, c, x0: j.p.x, z0: j.p.z, h0: hc, dcap: 0, out: 0, s0: hypot(j.v.x, j.v.z), plan: null, dit: -1, k: 0, tenu: null, perdu: null, bouge: 0, fait: false, b0: 0, lx: null, vr: C.vr, vers: V.h, gene: null };
  const P = { n, out: 0, s0: D.s0, x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
  vers(c, hc, j.v.x, j.v.z, e0); const v0x = e0.x, v0z = e0.z;
  vers(c, hc, C.bx - j.p.x, C.bz - j.p.z, e0); const bx = e0.x, bz = e0.z;
  const kP = C.pose ?? 1, lx = (2 * (bx - C.qx)) / T - v0x, lz = (2 * (bz - C.qz)) / T - v0z, v1x = lx * kP, v1z = lz * kP, dx = 0.5 * (lx - v1x), dz = 0.5 * (lz - v1z);
  // le corps tourne d'un seul mouvement, du cap d'avant à celui de la sortie, et passe par celui du contact
  const cap0 = c * enrouler(j.cap - hc), reste = V.stop ? 0 : c * enrouler(V.h - hc), w1 = cap0 * reste < 0 ? Math.sign(reste) * Math.min(1.4 * Math.abs(cap0) / T, 2.8 * Math.abs(reste), 6) : 0;
  let x = 0, z = 0;
  for (let i = 0; i <= nT; i++) {
    const u = i / nT, u2 = u * u, u3 = u2 * u;
    P.x[i] = x; P.z[i] = z;
    P.cap[i] = cap0 * (2 * u3 - 3 * u2 + 1) + w1 * T * (u3 - u2);
    const w = Math.min(1, (i + 0.5) / nT), f = rampe(w), e = 30 * w * w * (1 - w) * (1 - w); // (e : l'élan du petit pas, nul aux deux bouts)
    x += (v0x + (v1x - v0x) * f + dx * e) * PAS; z += (v0z + (v1z - v0z) * f + dz * e) * PAS;
  }
  D.plan = P; D.v1x = v1x; D.v1z = v1z; D.w1 = w1;
  ecrireSuite(D, nT, v1x, v1z, w1, V);
  auPlan(P, T, e1); corriger(P, 0, T, bx - C.qx - e1.x, bz - C.qz - e1.z);
  D.reste = reste;
  return D;
}

/** La fiche et le trajet d'une prise au sol. */
export function tracerPrise(j, C, V) {
  const P0 = PRISES[C.type], D = trajetPrise(j, C, V), { T } = C, reste = D.reste;
  // ── les pieds ──
  const vT = hypot(D.v1x, D.v1z), tient = P0.tient, apres = apresPour(V.stop, reste, tient), duree = T + apres;
  // l'appui : sous le corps, hors du chemin de la balle (placeAppui) ; il porte jusqu'à ce que l'autre se repose (ecrirePas)
  const xS = phasePied(j.phase, C.pied), decolleS = Math.max(0, Math.min(T - 0.13, C.garde ? T - 0.17 : Math.max(C.tp - 0.02, T - 0.2)));
  D.F = {
    ctl: C.type, T, duree, vT, garde: C.garde, lance: C.lance, stop: V.stop, reste, portee: 1.15,
    touches: [{ t: T, pied: 'S', surface: P0.surface, ici: [C.qx, C.qz], tient, v: [0, 0, 1] }],
    appuis: { S: [[-1, decolleS, C.qx * 0.5, -0.1, 0, 0]], O: [C.garde ? [-1, 9, C.ox, C.oz, 0, 0, T] : [C.tp, 9, C.ox, C.oz, 8, 0, T]] },
    repose: { part: 0.115, arret: [0.15, 0.17, 0.02, -14] },
    passages: {}, fin: { pied: 'S', phase: 0.1 }, regard: T + tient + 0.12,
    phase: [[0, xS > 0.88 ? xS - 1 : xS], [T, 0.76]],
  };
  ecrirePas(D, V);
  return D;
}

/** La part de la foulée où un pied porte, dans les premiers pas (il pousse : plus longtemps que dans une course lancée). */
const porteA = (s) => clamp(0.5 - 0.055 * (s - 1.5), 0.27, 0.5);
/** L'allure du trajet à l'instant t du geste (m/s). */
function allureA(P, t) { auPlan(P, t - 0.01, e0); auPlan(P, t + 0.01, e1); return hypot(e1.x - e0.x, e1.z - e0.z) / 0.02; }
/**
 * (22/12, au soir) Les pas de la sortie, écrits sur le trajet et avec lui : le pied qui l'a prise se repose, l'autre part, passe devant, se
 * pose, et ainsi de suite au rythme d'un départ (corps.js, APPUIS), jusqu'à ce que la foulée reprenne la main, sur le même pied au même
 * instant (F.phase). Un pied se pose là où sera sa hanche au milieu de son appui, un peu en arrière quand il pousse, déjà tourné comme le
 * corps le sera. S'il s'arrête, il se repose à côté d'elle et plus rien ne bouge.
 *
 * C'est récrit au contact, pour le stick tel qu'il est alors : ces pas n'étaient écrits qu'au départ du geste ; poussé juste après, le
 * stick changeait la course sans changer les pieds, et il repartait les deux derrière lui, plantés comme pour un arrêt.
 */
export function ecrirePas(D, V) {
  const F = D.F, P = D.plan, T0 = F.touches[0], fin = T0.t + T0.tient, { S, O } = F.appuis, K = F.phase;
  S.length = O.length = 1; K.length = 2; F.stop = V.stop; F.n = (F.n ?? 0) + 1;
  if (F.repose.leve != null) S[0][1] = F.repose.leve;
  if (V.stop) {
    const [d, x, z, lacet] = F.repose.arret, tS = fin + d, tF = Math.max(F.duree, tS + 0.02);
    O[0][1] = 9; O[0][5] = 0;
    if (F.repose.leve != null && F.vT < 0.6) S[0][1] = 9; else S.push([tS, 9, x, z, lacet, null]); // (la poitrine, sur place : il ne bouge plus)
    K.push([tS, 1], [tF, 1 + 0.6 * (tF - tS)]);
    return;
  }
  const tS = fin + F.repose.part, s0 = allureA(P, tS), f = s0 < 5.6 ? Math.max(cadence(s0, true), APPUIS.depart) : cadence(s0, true), p0 = porteA(s0);
  // (l'appui du contact pivote avec le corps, jusqu'au bout de son tour s'il est court ; il part quand l'autre porte, un peu avant s'il court)
  O[0][1] = tS - (0.5 - p0) / f + (s0 < 2 ? 0.04 : 0); O[0][5] = clamp((F.reste / DEG) * 0.35, -30, 30);
  for (let k = 0; k < 3; k++) {
    const t = tS + (0.5 * k) / f, s = allureA(P, t), p = porteA(s) / f, u = t + 0.5 * p, a = clamp(((allureA(P, u) - s) * 2) / p, -6, 6);
    auPlan(P, t, e0); const cap = e0.cap; auPlan(P, u, e0);
    // [de, à, x, z, lacet à la pose, lacet au départ, vu du corps à quel instant, combien il se pose devant la hanche]
    (k % 2 ? O : S).push([t, k < 2 ? t + p : 9, (k % 2 ? -1 : 1) * (k ? 0.075 : 0.09), -0.014 * a, (e0.cap - cap) / DEG + (k % 2 ? 4 : -4), null, u, 0.5 * p * s - 0.014 * a]);
  }
  for (let k = 0; k < 4; k++) K.push([tS + 0.25 * k, 1 + 0.25 * k * f]);
}

/**
 * Le trajet après le contact (à partir du pas i0 du plan) : de l'allure qu'il a vers celle qu'il veut, d'une poussée qu'un corps peut
 * donner, et le corps qui finit de se tourner, sur le même élan.
 */
function ecrireSuite(D, i0, vx, vz, w, V) {
  const P = D.plan, c = D.c, tx = V.stop ? 0 : c * sin(V.h - D.h0) * V.v, tz = V.stop ? 0 : cos(V.h - D.h0) * V.v;
  const fin = V.stop ? P.cap[i0] : P.cap[i0] + enrouler(c * enrouler(V.h - D.h0) - P.cap[i0]), W = 9;
  let x = P.x[i0], z = P.z[i0], cap = P.cap[i0], r = w;
  for (let i = i0; i <= P.n; i++) {
    P.x[i] = x; P.z[i] = z; P.cap[i] = cap;
    const t = (i - i0) * PAS, dx = tx - vx, dz = tz - vz, d = hypot(dx, dz), s = hypot(vx, vz);
    // (accélérer coûte plus que freiner ou tourner : corps.js)
    const face = d > 1e-6 && s > 0.3 ? (dx * vx + dz * vz) / (d * s) : 1, am = face > 0 ? CORPS.a0 * Math.max(0.3, 1 - s / (1.15 * Math.max(1, V.v ?? 1))) + 4 * (1 - face) : 12;
    const m = Math.min(d, am * Math.min(1, 0.3 + t / 0.09) * PAS);
    if (d > 1e-6) { vx += (dx / d) * m; vz += (dz / d) * m; }
    x += vx * PAS; z += vz * PAS;
    r += (W * W * (fin - cap) - 2 * W * r) * PAS; r = clamp(r, -8.5, 8.5); cap += r * PAS;
  }
}

/** Au contact : la suite du trajet est récrite vers le stick tel qu'il est maintenant. Renvoie quand le geste rend la main (s de geste). */
export function suitePrise(j, D, t, V) {
  const P = D.plan, i0 = Math.min(P.n - 2, Math.max(1, Math.round(t / PAS)));
  const vx = (P.x[i0] - P.x[i0 - 1]) / PAS, vz = (P.z[i0] - P.z[i0 - 1]) / PAS, w = (P.cap[i0] - P.cap[i0 - 1]) / PAS;
  ecrireSuite(D, i0, vx, vz, w, V);
  const F = D.F;
  F.reste = V.stop ? 0 : enrouler(D.c * enrouler(V.h - D.h0) - P.cap[i0]);
  F.duree = t + apresPour(V.stop, F.reste, F.touches[0].tient);
  ecrirePas(D, V);
  return F.duree;
}

/** Ce que le corps peut encore se décaler en route, en tout (m) : au-delà, c'est la jambe qui va chercher la balle. */
const BOUGE = 0.26;
const Q0 = { x: 0, z: 0 };
/**
 * En route : la balle n'est pas tout à fait où on l'attendait, ou il a été bousculé. Le corps se recale sans à-coup, de ce qu'il peut ;
 * un petit écart, la jambe s'en charge. Renvoie la distance du corps à la balle au contact (m) si rien ne change plus.
 */
export function recalerPrise(j, g, b) {
  const D = g.donnees, F = FICHES[D.type], T = D.F.T, reste = T - g.t;
  balleApres(b, reste, B);
  auPlan(D.plan, g.t, e0); auPlan(D.plan, T, e1);
  vers(D.c, D.h0, B.x - j.p.x, B.z - j.p.z, Q0); Q0.x -= e1.x - e0.x; Q0.z -= e1.z - e0.z;
  const T0 = D.F.touches[0].ici;
  const qx = clamp(Q0.x, Math.max(F.ici[0] - F.jeu[0], T0[0] - 0.06), Math.min(F.ici[0] + F.jeu[0], T0[0] + 0.06));
  const qz = clamp(Q0.z, Math.max(F.ici[1] - F.jeu[1], T0[1] - 0.05), Math.min(F.ici[1] + F.jeu[2], T0[1] + 0.05));
  let ex = Q0.x - qx, ez = Q0.z - qz; const e = hypot(ex, ez), max = Math.min(2.4 * reste * reste, BOUGE - D.bouge);
  if (e > 0.02 && reste > 0.05 && max > 0) {
    const k = Math.min(1, max / e); ex *= k; ez *= k; D.bouge += e * k;
    corriger(D.plan, g.t, T, ex, ez); Q0.x -= ex; Q0.z -= ez;
  }
  T0[0] = Q0.x; T0[1] = Q0.z;
  return hypot(Q0.x, Q0.z);
}

/** Où sera son corps (monde) dans h s après l'instant t du geste, s'il suit son trajet : out.x, out.z, out.cap (monde). */
export function corpsPrise(j, D, t, h, out) {
  auPlan(D.plan, t, e0); auPlan(D.plan, t + h, e1);
  const dx = e1.x - e0.x, dz = e1.z - e0.z, s = sin(D.h0), k = cos(D.h0);
  out.x = j.p.x + D.c * dx * k + dz * s; out.z = j.p.z - D.c * dx * s + dz * k; out.cap = enrouler(D.h0 + D.c * e1.cap);
  return out;
}

export { TEMPS as TEMPS_PRISE };
/** (la portée où la jambe peut encore aller la chercher) */
export const PORTEE_PRISE = Math.max(0.74, JEU.controleA + 0.12);
