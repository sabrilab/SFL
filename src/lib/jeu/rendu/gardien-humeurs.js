// Ce que le gardien fait quand le danger est passé (23/12, Bola : « plus présent, plus naturel ») : lu dans la simulation, sans rien y
// changer, dessiné par rendu/gardien-corps.js (HUMEURS).
//
//   · Il vient de sortir une balle, et elle est loin, dehors, ou aux siens : il serre le poing, ou il montre à un partenaire qui prendre,
//     ou il tape dans ses mains. Le danger revient : il s'arrête net, et reprend sa garde.
//   · Il encaisse : les mains sur la tête, ou sur les hanches, la tête basse, qui dit non ; puis il tape dans ses mains, on repart.
//   · Un coup franc devant lui (24/12) : de son poteau, il règle son mur. Un bras les pousse du côté où ils doivent aller, il leur crie ; ils y
//     sont : la paume devant lui, « là, bouge plus », et il reprend sa garde de l'autre côté.
//   · Les siens marquent, à l'autre bout : les bras en l'air, ou le poing. Le sifflet final : gagné, perdu, ou deux claquements de mains.
import { butDe } from '../sim/constantes.js';

const APRES = ['poing', 'crie', 'tape'], ENCAISSE = ['tete', 'battu'], MARQUE = ['bravo', 'poing', 'bravo'];
const MUR = { apres: 0.22, pres: 0.42, arrete: 0.24, tient: 0.62 }; // s après la faute ; ils y sont, à tant de leur place (m) ; sa paume se lève en tant (s), et tient
const LIBRE = 3.2; // s : plus longtemps que ça après son arrêt, il est passé à autre chose

/** cache : un objet propre au joueur ; debout : il est sur ses pieds, sans geste en cours. Rend { nom, t (s), c (le côté), k (0 à 1), v (0 à 1 : la fin du geste, pour qui en a une) } ou null. */
export function humeurDe(M, j, cache, debout) {
  const b = M.balle, H = (cache.humeur ??= { nom: null, t0: 0, c: 1, coupe: null, arret: -9, but: null, attend: null, suite: null, n: 0, out: { nom: null, t: 0, c: 1, k: 1, v: 0 } });
  const dBut = Math.hypot(b.p.x, b.p.z - butDe(j.e)), q = b.possesseur != null ? M.joueurs[b.possesseur] : null;
  if (M.t < H.t0 - 1 || M.t < H.arret || (H.coupe != null && M.t < H.coupe - 0.2)) { H.nom = H.attend = H.suite = H.coupe = null; H.arret = -9; H.but = null; } // (une autre partie)

  if (M.phase === 'but') {
    const n = M.score[0] * 64 + M.score[1];
    if (H.but !== n) { H.but = n; H.nom = null; const pris = M.butEquipe !== j.e; H.attend = pris ? ENCAISSE[(n + j.i) % 2] : MARQUE[(M.score[j.e] + j.i) % 3]; H.des = M.t + (pris ? 0.2 : 0.45); H.suite = null; }
  } else if (M.phase === 'fin' && M.final) {
    if (H.but !== M.final) { H.but = M.final; H.nom = null; const g = M.final.e; H.attend = g < 0 ? 'tape' : g === j.e ? 'bravo' : ENCAISSE[j.i % 2]; H.des = M.t + 0.35; H.suite = null; H.fin = null; }
  } else if (H.but != null) { H.but = null; H.nom = H.attend = H.suite = null; if (M.butEquipe !== j.e && M.phase === 'engagement') { H.attend = 'tape'; H.des = M.t + 0.15; } }

  if (M.phase === 'jeu') {
    // il vient de la repousser
    if (b.garde == null && b.dernier === j.i && b.dernierT > H.arret + 0.3 && j.g?.donnees?.parade) { H.arret = b.dernierT; H.attend = APRES[H.n++ % 3]; H.des = M.t + 0.12; H.fin = M.t + LIBRE; }
    if (b.garde === j.i) { H.attend = null; if (H.nom) H.coupe ??= M.t; }
    // la télé le montre (sim/coupe.js) : il fête son arrêt à l'image, dès que le plan s'ouvre ou qu'il est relevé, puis il replace les siens
    const C = M.coupe;
    if (C && C.j === j.i && H.plan !== C.t0) { H.plan = C.t0; H.nom = null; H.attend = 'rage'; H.des = C.de + 0.12; H.fin = C.a; H.suite = 'crie'; }
    const mort = !!(M.hors || M.arret), danger = !mort && b.garde !== j.i && ((q ? q.e !== j.e && dBut < 11 : dBut < 7.5) || (!!b.tir && b.tir.e !== j.e));
    if (danger) { H.des = Math.max(H.des ?? 0, M.t + 0.25); if (H.nom) H.coupe ??= M.t; }
    if (H.attend && H.fin != null && M.t > H.fin) H.attend = null;
    // le mur : de quel côté les pousser, vu de lui (1 : sa gauche)
    const W = M.arret && M.arret.e !== j.e ? M.mur : null;
    if (W && H.mur !== W && M.arret.pret == null) { H.mur = W; H.place = null; H.cote = 0; if (H.nom) H.coupe ??= M.t; H.attend = 'mur'; H.des = M.t + MUR.apres; H.fin = null; H.suite = null;
      for (const i of W.hommes) H.cote -= (W.places[i].x - M.joueurs[i].p.x) * Math.sign(butDe(j.e)); if (Math.abs(H.cote) < 1.5) H.cote = -W.cote * Math.sign(butDe(j.e)); } // (ils viennent de partout : vers le poteau)
    if (H.nom === 'mur' || H.attend === 'mur') {
      if (W && H.place == null && W.hommes.every((i) => Math.hypot(W.places[i].x - M.joueurs[i].p.x, W.places[i].z - M.joueurs[i].p.z) < MUR.pres)) H.place = M.t;
      if (!W || M.arret.part != null || (H.place != null && M.t > H.place + MUR.arrete + MUR.tient)) { if (H.attend === 'mur') H.attend = null; if (H.nom === 'mur') H.coupe ??= M.t; }
    }
  }
  if (H.attend && debout && M.t >= H.des) { H.nom = H.attend; H.attend = null; H.t0 = M.t; H.coupe = null; H.c = (H.nom === 'mur' ? H.cote : b.p.x * -Math.sign(butDe(j.e))) >= 0 ? 1 : -1; H.fin = null; }
  if (H.nom === 'rage' && H.suite && M.t - H.t0 > 1.4) { H.nom = H.suite; H.suite = null; H.t0 = M.t; }
  if (!H.nom) return null;
  const o = H.out; o.nom = H.nom; o.t = M.t - H.t0; o.c = H.c; o.k = H.coupe == null ? 1 : Math.min(1, Math.max(0, 1 - (M.t - H.coupe) / 0.18));
  o.v = H.nom === 'mur' && H.place != null ? Math.min(1, Math.max(0, (M.t - H.place) / MUR.arrete)) : 0;
  if (o.k <= 0 || o.t > 6) { H.nom = null; return null; }
  return o;
}
