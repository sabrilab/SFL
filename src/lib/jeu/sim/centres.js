// Le défenseur sous un centre (24/12, Bola : « un jeu triple A, avec des animations similaires à FC Mobile et à FIFA 27 »). Avant, pendant
// le vol, le défenseur le plus proche trottait vers le receveur, les bras le long du corps, et le regardait reprendre la balle : sur
// dix-huit matchs mesurés, quatre-vingt-quatre reprises, pas un seul geste du défenseur.
//
//   · Il lit le vol (balleHaute) : qui attend la balle, où il sera, dans combien de temps, et ce qu'il va en faire (de la tête, du
//     corps, de volée). Il a besoin d'un instant pour le lire, moins s'il est fort.
//   · Il prend son homme (defendreHaute) : côté but, un peu du côté d'où elle vient, à un bras de lui ; plus loin et de biais s'il arme
//     une volée, pour ne pas rester dans sa jambe. Il y va en courant, finit en pas chassés, et voit la balle et l'homme.
//   · Il l'attaque avant lui, une fois sur deux ou presque, quand elle passe d'abord à sa portée : il la dégage. Sinon il saute avec lui,
//     au même instant : le premier sur elle la touche, l'autre finit son saut. Il monte même si elle passe hors de sa portée : il gêne.
//
// Celui qu'une main dirige : stick lâché, il suit et saute comme les autres ; il ne dégage que si on le lui demande.
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne) ; le hasard dans le flux « duels ».
import { BX, LB, butDe, sens } from './constantes.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { clamp } from './corps.js';
import { lancerReprise } from './gestes.js';
import { choisirReprise, estTete, volDe } from './reprises.js';
import { ecarterCoequipiers, rdv, tempsArrivee } from './ia.js';
import { tientGarde } from './defense.js';

/** Les réglages (m, s, rad). */
export const CENTRE = {
  lit: 0.14,                                   // le temps de voir que la balle part en l'air
  // où il se tient selon ce que l'autre va faire : à tant de lui, tourné de tant de la direction de son but
  place: { tete: { d: 0.7, a: 0.5 }, corps: { d: 0.78, a: 0.25 }, jambe: { d: 1.08, a: 0.75 } },
  avance: 0.12,                                // il veut y être tant avant elle
  attaque: [0.3, 0.25], avant: 0.04,           // il l'attaque : si souvent, et tant de plus par niveau ; au moins tant avant l'autre
  saute: 1.74,                                 // au-dessus, il saute ; en dessous, il y va debout
  avec: [-0.02, 0.07],                         // il saute avec lui : son contact, autour du sien
  pres: 1.3,                                   // et seulement s'il sera contre lui, à l'allure où il va
  monte: [0.7, 0.2], portee: 0.52,             // elle passe trop loin de lui : il monte quand même, si souvent et tant de plus par niveau, avec elle à tant de son front
};
const GENRE = ['tete', 'corps', 'corps', 'corps', 'corps'], HAUT = [1.55, 1.27, 0.95, 0.5, 0.3];

/**
 * Une balle en l'air pour un joueur de champ, servie par un des siens, une fois par pas : { R (celui qui l'attend), x, z (où sera son
 * corps), T (dans combien de temps), y (à quelle hauteur), genre (tete, corps, jambe), fx, fz (d'où elle vient, vu de lui) } ; null sinon.
 */
export function balleHaute(m) {
  const H = (m._haute ??= { pas: -1, ok: false, touche: -9, R: null, x: 0, z: 0, T: 0, y: 0, genre: '', fx: 0, fz: 0, vol: null });
  if (H.pas === m.pas) return H.ok ? H : null;
  H.pas = m.pas;
  const b = m.balle, R = b.recepteur != null ? m.joueurs[b.recepteur] : null, suite = H.ok && H.touche === b.dernierT;
  H.ok = false;
  if (m.phase !== 'jeu' || m.hors || m.arret || !R || R.gardien || R.absent || b.garde != null || b.possesseur != null) return null;
  if (b.dernier == null || b.dernier === R.i || m.joueurs[b.dernier].e !== R.e) return null;
  if (!(b.p.y >= 0.6 || b.v.y > 2 || (suite && b.p.y > 0.3))) return null;
  const D = R.g && !R.g.fait && R.g.donnees?.rep ? R.g.donnees : null, dm = R.demande?.rep, v = hypot(b.v.x, b.v.z) || 1;
  if (D) {
    const s = sin(D.h0), k = cos(D.h0), [qx, , qz] = D.ici0;
    H.T = Math.max(0, R.g.impact - R.g.t); H.y = D.by; H.genre = estTete(D.rep) ? 'tete' : 'jambe';
    H.x = D.bx - s * qz - k * D.c * qx; H.z = D.bz - k * qz + s * D.c * qx;
  } else if (dm) {
    H.T = Math.max(0, dm.t - m.t); H.genre = estTete(dm.type) ? 'tete' : 'jambe'; H.x = dm.x; H.z = dm.z;
    const V = volDe(m, H); H.y = V.y[Math.min(V.n - 1, V.i + Math.round(H.T * 60))];
  } else {
    const r = rdv(m, R); if (!r) return null;
    H.T = Math.max(0, r.t - m.t); H.y = HAUT[r.k]; H.genre = GENRE[r.k]; H.x = r.x; H.z = r.z;
  }
  H.R = R; H.touche = b.dernierT; H.fx = -b.v.x / v; H.fz = -b.v.z / v; H.ok = true;
  return H;
}

/** Il est à tant de l'homme : la place d'angle a (rad, depuis la direction de son but, vers d'où elle vient si positif). */
function place(j, H, d, a, out) {
  let gx = -H.x, gz = butDe(j.e) - H.z; const L = hypot(gx, gz) || 1; gx /= L; gz /= L;
  const s = sin(a), k = cos(a);
  out.x = clamp(H.x + d * (gx * k - gz * s), -BX + 0.5, BX - 0.5); out.z = clamp(H.z + d * (gx * s + gz * k), -LB + 0.3, LB - 0.3);
  return out;
}
const P = { x: 0, z: 0 };
/**
 * Où il se met, et le garde : côté but, du côté d'où elle vient ; de l'autre si elle arrive presque de face (il serait sur son chemin) ;
 * s'il n'a pas le temps d'y être, là où il peut, entre l'homme et le but autant que possible.
 */
function choisirPlace(m, j, H, K) {
  const G = CENTRE.place[H.genre], gx = -H.x, gz = butDe(j.e) - H.z, vient = atan2(gx * H.fz - gz * H.fx, gx * H.fx + gz * H.fz);
  const s = (Math.abs(vient) >= 1.3 ? 1 : -1) * (vient < 0 ? -1 : 1), ox = j.p.x - H.x, oz = j.p.z - H.z, ici = atan2(gx * oz - gz * ox, gx * ox + gz * oz);
  let a = clamp(ici, -1.9, 1.9);
  for (const q of K.cote ? [K.cote, -K.cote] : [s, -s]) {
    place(j, H, G.d, q * G.a, P);
    if (tempsArrivee(j, P.x, P.z) <= H.T - CENTRE.avance) { K.cote = q; a = q * G.a; break; }
  }
  // (il glisse d'une place à l'autre : l'homme change d'idée en route, pas lui d'un bond)
  const neuf = m.t - K.t > 0.1; K.t = m.t;
  K.a = neuf ? a : K.a + clamp(a - K.a, -0.05, 0.05); K.d = neuf ? G.d : K.d + clamp(G.d - K.d, -0.02, 0.02);
  return place(j, H, K.d, K.a, P);
}

/** Un des siens est déjà dessus : il la reprend, ou court la reprendre. « J'ai ! » : on n'y va pas à deux. */
export const dejaDessus = (m, j) => m.joueurs.some((o) => o !== j && o.e === j.e && !o.absent && (o.g ? o.g.donnees?.rep != null && !o.g.fait : o.demande?.rep != null));

/**
 * Hors de sa portée, il saute quand même, vers elle autant qu'il peut : le même vol, ramené à portée de son front dans T, et face où il
 * saute (vers = [x, z] : là où il va, et d'où elle vient).
 */
const W = { t0: 0, touche: 0, i: 0, n: 0, x: null, y: null, z: null, vers: { x: 0, z: 0 } };
function aPortee(j, V, H) {
  const T = H.T, i = Math.min(V.n - 1, V.i + Math.round(T * 60)), k = 0.6 * Math.min(T, 0.5), dx = V.x[i] - j.p.x - j.v.x * k, dz = V.z[i] - j.p.z - j.v.z * k, L = hypot(dx, dz) || 1, f = L > CENTRE.portee ? 1 - CENTRE.portee / L : 0;
  W.t0 = V.t0; W.touche = V.touche; W.i = V.i; W.n = V.n; W.y = V.y; W.x = V.x.map((x) => x - dx * f); W.z = V.z.map((z) => z - dz * f);
  W.vers.x = W.x[i] + 10 * (0.65 * dx / L + 0.35 * H.fx); W.vers.z = W.z[i] + 10 * (0.65 * dz / L + 0.35 * H.fz);
  return W;
}

const SPEC = { type: 'passe', p: 0.95 };
/** Il la dégage : vers l'avant, du côté où il est. */
const degage = (j) => ({ ...SPEC, dx: j.p.x > 0 ? 0.6 : -0.6, dz: sens(j.e) });

/**
 * Le défenseur j, le premier sur l'homme qui attend une balle en l'air (ia.js) : il le prend, l'attaque avant lui ou saute avec lui.
 * Renvoie faux si aucune balle n'est en l'air.
 */
export function defendreHaute(m, j, it) {
  const H = balleHaute(m), b = m.balle;
  if (!H || H.R.e === j.e || m.t - b.dernierT < CENTRE.lit) return false;
  const C = CENTRE, R = H.R, K = (j._mq ??= { touche: -9, t: -9, cote: 0, a: 0, d: 0, va: false, monte: false, face: { x: 0, y: 0, z: 0 } }), N = m.force[j.e];
  if (K.touche !== b.dernierT) { K.touche = b.dernierT; K.t = -9; K.cote = 0; K.va = m.rng.duels.u() < C.attaque[0] + C.attaque[1] * N; K.monte = m.rng.duels.u() < C.monte[0] + C.monte[1] * N; }
  j.intention = 'marque';
  // il l'attaque : elle passe à sa portée avant d'arriver à l'autre
  if (j.demande?.spec.avant != null) j.demande.spec.avant = m.t + H.T - C.avant;
  else if (K.va && !j.demande && H.T > 0.2 && H.T < 1.1 && !dejaDessus(m, j)) {
    const S = degage(j), V = volDe(m, H), c = choisirReprise(j, V, { x: b.p.x + S.dx * 10, z: b.p.z + S.dz * 10 }, S, { envie: 0.6, t: m.t, tMax: H.T - C.avant, autour: m.joueurs });
    if (c) { S.avant = m.t + H.T - C.avant; S.touche = b.dernierT; it.action = S; }
  }
  // il saute avec lui
  const k = 0.85 * Math.min(H.T, 0.5), dR = hypot(H.x - j.p.x - j.v.x * k, H.z - j.p.z - j.v.z * k);
  if (H.genre === 'tete' && !j.demande && !it.action && dR < C.pres && H.T < 0.54 && H.T > 0.12 && !dejaDessus(m, j)) {
    const S = degage(j), V = volDe(m, H), ou = { x: b.p.x + S.dx * 10, z: b.p.z + S.dz * 10 }, o = { force: H.y >= C.saute ? 'teteSautee' : 'tete', envie: 0, t: m.t, tMin: H.T + C.avec[0], tMax: H.T + C.avec[1] };
    let c = choisirReprise(j, V, ou, S, o);
    if (!c?.ok && K.monte) c = choisirReprise(j, aPortee(j, V, H), W.vers, S, o);
    if (c?.ok) { lancerReprise(m, j, c, { spec: S, t1: m.t, envie: 0 }).dispute = R.i; m.ev('duelTete', { j: j.i, o: R.i }); return true; }
  }
  // sa place : il y court, il y finit en pas chassés, entre la balle et l'homme
  const Q = choisirPlace(m, j, H, K), dx = Q.x - j.p.x, dz = Q.z - j.p.z, L = hypot(dx, dz), T = H.T - C.avance, calme = (1.2 * L) / Math.max(0.15, T) + 0.1;
  const garde = tientGarde(m, j, calme < 2.3 && L < 2.6, false, true), v = L < 0.06 ? 0 : garde ? Math.min(Math.max(calme, 2.2 * L), 3.4) : Math.min(Math.sqrt(13 * L), (1.15 * L) / Math.max(0.15, T - 0.2), 7.6);
  if (L > 1e-3) { it.dx = dx / L; it.dz = dz / L; }
  it.allure = clamp(v / 5, 0, 1); it.sprint = clamp((v - 5) / 2.8, 0, 1);
  const bx = b.p.x - j.p.x, bz = b.p.z - j.p.z, lb = hypot(bx, bz) || 1, rx = R.p.x - j.p.x, rz = R.p.z - j.p.z, lr = hypot(rx, rz) || 1;
  let hx = 0.55 * bx / lb + 0.45 * rx / lr, hz = 0.55 * bz / lb + 0.45 * rz / lr; if (hypot(hx, hz) < 0.3) { hx = bx / lb; hz = bz / lb; }
  K.face.x = j.p.x + 3 * hx; K.face.z = j.p.z + 3 * hz;
  it.contenir = garde; it.regard = garde ? K.face : b.p;
  j._place = { x: Q.x, z: Q.z, prio: true };
  if (!garde) ecarterCoequipiers(m, j, it);
  return true;
}
