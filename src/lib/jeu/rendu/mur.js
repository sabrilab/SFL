// Le mur d'un coup franc, tel qu'on le voit (24/12 ; sim/mur.js dit qui y est, et s'il saute). Une épaule contre l'autre, droits, les mains
// croisées devant eux, la balle des yeux. Quand la jambe du tireur part, ils se ramassent ; quand il frappe, la tête rentre dans les épaules, les
// yeux se ferment. S'ils sautent, ils montent ensemble, les jambes un peu repliées derrière eux, et se reçoivent sur leurs deux pieds.
//
//   · Les bras, la tête, les épaules : deux attitudes de rendu/gestuelle.js, mur (il attend) et murFrappe (à partir de la jambe du tireur).
//   · Le saut : son bassin et ses pieds, chacun leur courbe (sautMur), que rendu/attente.js pose. En l'air, le bassin est une chute libre ;
//     avant, ce qu'il faut plier pour partir à cette vitesse-là ; après, ce que ses jambes prennent pour l'arrêter.
//
// Pur : ni three, ni DOM.
import { MUR } from '../sim/mur.js';

export const CORPS_MUR = {
  tend: 0.035,                // au départ, ses jambes sont tendues : le bassin plus haut que debout, de tant (m)
  recoit: 0.4, prend: 0.82,   // il se reçoit en tant de secondes ; la part de sa vitesse que ses jambes ont à prendre
  replie: 0.085, recule: 0.13, // en l'air, ses pieds remontent sous lui, et passent derrière (m)
  pousse: 27, pointe: 40,     // son talon (deg) : à la fin de la poussée, puis en l'air
  pres: 0.6, lent: 1.3,       // à moins de tant de sa place (m), et moins vite que cela (m/s) : il y est, il croise les mains
  dure: 1.25,                 // de la jambe du tireur à la fin (s)
};
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * Où en est son saut, t secondes après qu'il a commencé à plier. out : { w, à quel point il saute ; y, son bassin ; pied, ses pieds au-dessus de
 * l'herbe ; recule, de combien ils passent derrière (m) ; talon (deg) ; vole, à quel point il vole }.
 */
export function sautMur(t, out) {
  const S = MUR.saut, X = CORPS_MUR, v0 = (4 * S.h) / S.vol, T = S.plie, fin = T + S.vol;
  out.w = out.y = out.pied = out.recule = out.talon = out.vole = 0;
  if (!(t > 0) || t >= fin + X.recoit) return out;
  out.w = lisse(t / 0.09) * (1 - lisse((t - fin - 0.5 * X.recoit) / (0.5 * X.recoit)));
  if (t < T) {
    const u = t / T; out.y = X.tend * u * u * (3 - 2 * u) + v0 * T * u * u * (u - 1); out.talon = X.pousse * lisse((u - 0.55) / 0.45);
  } else if (t < fin) {
    const v = (t - T) / S.vol, b = Math.sin(Math.PI * v) ** 2; // (b : ses jambes se replient, puis se tendent vers le sol)
    out.vole = Math.min(1, 5 * v * (1 - v)); out.pied = 4 * S.h * v * (1 - v) + X.replie * b; out.recule = X.recule * b; out.y = X.tend + 4 * S.h * v * (1 - v);
    out.talon = v < 0.5 ? X.pousse + (X.pointe - X.pousse) * lisse(v / 0.3) : X.pointe * (1 - 0.72 * lisse((v - 0.55) / 0.45));
  } else {
    const u = (t - fin) / X.recoit; out.y = X.tend * (1 - u * u * (3 - 2 * u)) - v0 * X.prend * X.recoit * u * (1 - u) * (1 - u); out.talon = 0.28 * X.pointe * (1 - lisse(u / 0.3));
  }
  return out;
}

/**
 * Ce que le mur fait à ce joueur, ou null (e.mur, rendu/etat.js) : { carte (l'attitude de ses bras : { nom, t0, c }), saut (depuis quand il
 * saute, s ; -1 : il reste au sol), frappe (depuis que la jambe du tireur est partie, s ; -1 : pas encore) }. retard : celui de l'affichage. cache.mur garde
 * la suite : le mur défait, il finit son geste.
 */
export function dansLeMur(M, j, retard, cache) {
  const W = M.mur ?? null, Q = W?.places[j.i];
  let X = cache.mur ?? null;
  if (!Q && !X) return null;
  X ??= cache.mur = { t: M.t, depuis: null, frappe: null, saute: null, carte: { nom: 'mur', t0: 0, c: 1, i: null, vers: null }, out: { carte: null, saut: -1, frappe: -1 } };
  if (Q) {
    const r = Q.rang * MUR.saut.decale;
    if (X.depuis == null && Math.hypot(Q.x - j.p.x, Q.z - j.p.z) < CORPS_MUR.pres && Math.hypot(j.v.x, j.v.z) < CORPS_MUR.lent) X.depuis = M.t;
    X.carte.c = Q.rang % 2 ? -1 : 1;
    X.frappe = W.frappe != null ? W.frappe + r : null; X.saute = W.t0 != null ? W.t0 + r : null;
  }
  // (une autre partie, le mur défait sans qu'on tire, son geste fini : plus rien)
  if (M.t < X.t - 0.01 || (!Q && (X.frappe == null || M.t - X.frappe > CORPS_MUR.dure || j.mode !== 'loco' || j.g))) { cache.mur = null; return null; }
  X.t = M.t;
  const o = X.out, K = X.carte;
  o.frappe = X.frappe != null ? M.t - X.frappe - retard : -1; o.saut = X.saute != null ? M.t - X.saute - retard : -1;
  if (o.frappe >= 0) { K.nom = 'murFrappe'; K.t0 = X.frappe; } else { K.nom = 'mur'; K.t0 = X.depuis ?? M.t; }
  o.carte = X.depuis != null || o.frappe >= 0 ? K : null;
  return o;
}
