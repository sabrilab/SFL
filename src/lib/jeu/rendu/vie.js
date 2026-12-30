// La vie sans ballon (23/12, Bola : « une grosse passe globale de naturalité, d'humain ») : ce que font ceux qui n'ont pas la balle, et où
// ils regardent. Lu dans la simulation, sans rien y changer (deux appareils en ligne n'ont pas à voir le même geste) ; dessiné par-dessus
// leurs pas par rendu/gestuelle.js. Sobre : un geste à la fois par équipe en plein jeu, et la plupart du temps, rien.
//
//   · IL LA DEMANDE. Il part dans l'espace (sim/appels.js), ou il est seul à portée du porteur : un bras en l'air, ou le doigt vers là où
//     il la veut. La passe part, il baisse le bras et court.
//   · IL L'A RATÉE. Son tir passe à côté, tape le poteau ou finit dans les gants : les mains sur la tête, la tête vers le ciel, ou un bras
//     qui jette tout ; celui qui la lui avait donnée applaudit quand même. Un défenseur s'est jeté devant (24/12) : un des siens frappe dans
//     ses mains. Sa passe est coupée : une main levée, pardon.
//   · IL VA TIRER LE CORNER (25/12). Un bras levé, droit ; il le baisse, prend son élan, et les siens partent.
//   · LE JEU EST ARRÊTÉ. Chacun souffle à sa façon : les mains sur les hanches ou sur les genoux, un revers sur le front, un doigt vers
//     celui qu'il faut prendre, deux claquements de mains pour repartir.
//   · LOIN DU JEU (24/12), arrêté, il attend, et ce n'est jamais deux fois pareil : une main sur la hanche, sur la nuque, il remonte sa
//     chaussette, s'essuie la joue sur sa manche, secoue ses bras. Chacun a ses gestes à lui, qu'il refait plus souvent que les autres.
//   · SES YEUX. Personne ne fixe la balle tout le match : loin d'elle, il tourne la tête une demi-seconde vers l'adversaire le plus proche
//     ou vers le but ; le porteur, lui, lève les yeux de son ballon pour voir à qui la donner.
//
// Le jeu passe toujours avant : la balle vient à lui, il a un geste à faire, il sprinte, et le bras retombe.
import { butDe } from '../sim/constantes.js';

const VIES = new WeakMap(), LOIN = -99;
/**
 * Combien de temps chaque geste reste (s), et jusqu'à quelle vitesse on le garde (m/s) ; fin : plié en deux, il se redresse dès qu'il repart
 * (25/12 : il trottinait, les mains sur les genoux) ; debout (26/12) : un geste d'arrêt, il le lâche dès qu'il veut courir (il repartait en
 * courant, les mains sur les hanches, pendant près d'une seconde).
 */
const GESTES = {
  signe: { d: 6, v: 8 }, appel: { d: 1.25, v: 8 }, appelDevant: { d: 1.1, v: 8 }, pardon: { d: 1, v: 6.6 }, applaudit: { d: 1.3, v: 4.6 },
  tete: { d: 2.8, v: 4.4 }, depit: { d: 2.4, v: 4.4 }, cielRate: { d: 1.7, v: 4.4 }, aCa: { d: 1.95, v: 4.4 }, visage: { d: 2.15, v: 4.4 },
  uneHanche: { d: 4.2, v: 1.9, debout: true }, nuque: { d: 2.6, v: 1.9, debout: true }, secoueBras: { d: 1.9, v: 1.9, debout: true }, chaussette: { d: 2.05, v: 0.5, fin: 0.5 }, joue: { d: 1.12, v: 3.4 },
  hanches: { d: 4, v: 1.9, debout: true }, souffle: { d: 5, v: 1.9, debout: true }, genouxMains: { d: 3.4, v: 0.35, fin: 0.5 }, front: { d: 1.35, v: 1.5 }, montre: { d: 1.5, v: 4 }, allez: { d: 1.15, v: 4 },
};
/** Il veut courir (plus de 2,6 m/s) : ce que son intention demande, avant même d'y être. */
const court = (j) => { const it = j.int; return !!it && !!(it.dx || it.dz) && (it.v > 0 ? it.v : 5 * it.allure + 2.8 * it.sprint) > 2.6; };
const RATE = ['tete', 'aCa', 'cielRate', 'visage', 'depit'];
/** Le jeu arrêté, puis loin du jeu : ce que valent ces gestes, avant les goûts de chacun ; et ce que la fatigue y ajoute. */
const PAUSE = { souffle: 1, uneHanche: 1, montre: 1.1, secoueBras: 0.8, front: 0.7, allez: 0.8, chaussette: 0.7, nuque: 0.5, joue: 0.5, hanches: 0.4, genouxMains: 0.2 };
const LOIN_DU_JEU = { uneHanche: 1, souffle: 0.6, secoueBras: 0.6, nuque: 0.6, joue: 0.6, front: 0.5, chaussette: 0.5, montre: 0.35 };
/** (25/12) Au corner, devant le but : ils se montrent leur homme, se réveillent ; personne ne souffle les mains sur les genoux. */
const DEVANT_LE_BUT = { montre: 1.4, allez: 1, secoueBras: 0.8, front: 0.3 };
const LAS = { genouxMains: 2.2, souffle: 1.2, front: 0.7, hanches: 0.6 };

function neuve(M) {
  return {
    t: LOIN, n: 0, g: M.joueurs.length * 7919 + 13, tir: null, passe: null, mort: null, signe: null, appelT: [LOIN, LOIN],
    j: M.joueurs.map((j) => ({ nom: null, t0: 0, fin: 0, c: 1, attend: null, des: 0, repos: LOIN, libre: 0, fige: 0, puis: LOIN, dernier: null, gout: gouts(M.joueurs.length * 31 + j.i), oeil: { de: LOIN, a: LOIN, x: 0, y: 0, z: 0, suite: 1 + 0.37 * j.i }, r: { x: 0, y: 0, z: 0 } })),
  };
}
/** Un hasard à lui (0 à 1), sans toucher à celui de la simulation. */
const de = (V) => { V.g = (Math.imul(V.g, 1103515245) + 12345) & 0x7fffffff; return (V.g >>> 8) / 0x7fffff; };
/** Ses gestes à lui : ce que chacun aime faire (0,25 à 2,2). */
function gouts(n) { const V = { g: Math.imul(n, 48271) & 0x7fffffff }, G = {}; de(V); for (const k of Object.keys(PAUSE)) G[k] = 0.25 + 1.95 * de(V) ** 2; return G; }
/** L'un de ces gestes, selon ses goûts et sa fatigue ; jamais deux fois de suite le même. */
function choisir(V, q, liste, las) {
  let S = 0; const w = (k) => (k === q.dernier ? 0 : (liste[k] + (LAS[k] ?? 0) * las) * q.gout[k]);
  for (const k in liste) S += w(k);
  let r = de(V) * S; for (const k in liste) if ((r -= w(k)) <= 0) return k;
  return 'souffle';
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** La vie de ce match-là, à jour à cet instant ; null hors d'un vrai match (la ville, un duel de rue). */
export function vieDe(M) {
  if (!M.score || !M.joueurs || M.joueurs.length < 4 || M.terrain === 'rue') return null;
  let V = VIES.get(M); if (!V || V.j.length !== M.joueurs.length || M.t < V.t - 0.5) VIES.set(M, (V = neuve(M)));
  if (M.t > V.t) { observer(M, V); V.t = M.t; }
  return V;
}

/** Sa fatigue (0 à 1) : son souffle court, et le match qui avance. */
const lasDe = (M, j) => Math.max(0, Math.min(1, (M.effectif ? (0.8 - (j.souffle ?? 1)) / 0.5 : 0) + 0.35 * (1 - (M.reste ?? 0) / (M.duree || 1))));
/** nom, dans des (s), de ce côté-là (c : 1 sa gauche, -1 sa droite). */
function demander(M, V, i, nom, des, c = de(V) < 0.5 ? 1 : -1) { const q = V.j[i]; if (q.nom && GESTES[nom].d < 1.6 && M.t < q.fin) return; q.attend = nom; q.des = M.t + des; q.c1 = c; }

function observer(M, V) {
  const b = M.balle, J = M.joueurs, dt = Math.min(0.1, M.t - V.t), mort = M.arret ?? M.hors ?? (M.phase === 'engagement' || M.phase === 'mitemps' ? M.phase : null);
  const p = b.possesseur != null ? J[b.possesseur] : null;
  if (M.fete || M.phase === 'but' || M.phase === 'intro' || M.phase === 'fin') { V.tir = V.passe = null; V.mort = null; for (const q of V.j) q.nom = q.attend = null; return; }

  // ── son tir : on le suit jusqu'au bout ──
  if (b.tir && b.tir.j != null && V.tir?.t0 !== b.tir.t0) V.tir = { j: b.tir.j, e: b.tir.e, t0: b.tir.t0, passeur: V.donne?.r === b.tir.j && M.t - V.donne.t < 6 ? V.donne.j : null };
  const T = V.tir;
  if (T) {
    const dehors = M.hors && (M.hors.genre === 'corner' || M.hors.genre === 'sortieBut'), pris = b.garde != null && J[b.garde].e !== T.e, repousse = !b.tir && b.dernier != null && J[b.dernier].gardien && J[b.dernier].e !== T.e;
    if (dehors || pris || repousse) {
      demander(M, V, T.j, RATE[V.n++ % RATE.length], 0.12 + 0.2 * de(V));
      if (T.passeur != null && de(V) < 0.7) demander(M, V, T.passeur, 'applaudit', 0.45 + 0.3 * de(V));
      V.tir = null;
    } else if (!b.tir && b.dernier != null && !J[b.dernier].gardien && J[b.dernier].e !== T.e && b.dernierT > T.t0) {
      // (24/12, sim/contre.js) un défenseur s'est jeté devant : une fois sur deux le tireur n'en revient pas, et un copain de l'autre frappe dans ses mains
      if (de(V) < 0.5) demander(M, V, T.j, RATE[V.n++ % RATE.length], 0.2 + 0.2 * de(V));
      let o = null, bd = 15; for (const k of J) if (k.e === J[b.dernier].e && k.i !== b.dernier && !k.gardien && !k.absent) { const d = dist(k.p, J[b.dernier].p); if (d < bd) { bd = d; o = k; } }
      if (o && de(V) < 0.6) demander(M, V, o.i, 'allez', 0.45 + 0.4 * de(V));
      V.tir = null;
    } else if (M.t - T.t0 > 2.6 || (p && !p.gardien)) V.tir = null;
  }
  // ── sa passe : à qui, et qui l'a eue ──
  if (b.recepteur != null && b.possesseur == null && b.dernier != null && V.passe?.t !== b.dernierT && J[b.dernier].e === J[b.recepteur].e) V.passe = { j: b.dernier, r: b.recepteur, t: b.dernierT };
  const P = V.passe;
  if (P) {
    if (p && p.e === J[P.j].e) { if (p.i !== P.j) V.donne = { j: P.j, r: p.i, t: M.t }; V.passe = null; }
    else if ((p && !p.gardien) || (M.hors && M.hors.e !== J[P.j].e)) { if (M.t - P.t < 3 && de(V) < 0.55) demander(M, V, P.j, 'pardon', 0.18 + 0.15 * de(V)); V.passe = null; }
    else if (M.t - P.t > 3) V.passe = null;
  }

  // ── il la demande ──
  if (!mort && p && !p.gardien && M.phase === 'jeu' && M.t - V.appelT[p.e] > 2.2) {
    let o = null, bn = 0;
    for (const j of J) {
      if (j.e !== p.e || j === p || j.gardien || j.absent || j.mode !== 'loco' || M.t < V.j[j.i].repos) continue;
      const d = dist(j.p, p.p); if (d < 5 || d > 19) continue;
      const lance = (j.vu && M.t < j.vu.t) || (j.prof && M.t < j.prof.t) || (j.demarque && M.t < j.demarque.t) || (j.va && j.va.x) ? 1 : 0;
      // (seul : personne à 2,6 m, et personne sur le chemin de la passe)
      let l = 9, ch = 9; const ux = (j.p.x - p.p.x) / d, uz = (j.p.z - p.p.z) / d;
      for (const k of J) { if (k.e === j.e || k.absent) continue; l = Math.min(l, dist(k.p, j.p)); const s = (k.p.x - p.p.x) * ux + (k.p.z - p.p.z) * uz; if (s > 0.5 && s < d) ch = Math.min(ch, Math.abs((k.p.x - p.p.x) * uz - (k.p.z - p.p.z) * ux)); }
      const Q = V.j[j.i]; Q.libre = l > 2.6 && ch > 1.3 ? Q.libre + dt : 0;
      const n = (lance ? 1.2 : 0) + (Q.libre > 0.7 ? 0.9 + 0.1 * Math.min(5, l) : 0) - 0.03 * d;
      if (n > bn && (lance ? l > 1.6 : Q.libre > 0.7)) { bn = n; o = j; }
    }
    if (o) {
      V.appelT[p.e] = M.t + 1.6 * de(V); V.j[o.i].repos = M.t + 6;
      const s = Math.hypot(o.v.x, o.v.z), versLui = Math.cos(o.cap) * (p.p.x - o.p.x) - Math.sin(o.cap) * (p.p.z - o.p.z) >= 0 ? 1 : -1;
      if (de(V) < 0.72) demander(M, V, o.i, s > 3 && de(V) < 0.45 ? 'appelDevant' : 'appel', 0, versLui);
    }
  }

  // ── (25/12) le corner : celui qui va le tirer lève un bras, le baisse, et les siens partent. Dès qu'un pouce tient le bouton ; l'ordinateur, une
  // demi-seconde avant ──
  const A = M.arret, T0 = A ? V.j[A.tireur] : null;
  if (T0 && T0.nom !== 'signe') T0.nom = T0.attend = null; // (il a la balle à jouer : les mains sur les genoux, c'est pour les autres)
  if (A?.places && V.signe !== A && A.pret != null && (A.spec || A.lance || (!M.humains[A.e] && M.t > A.pret + A.regarde - 0.5))) { V.signe = A; T0.nom = null; demander(M, V, A.tireur, 'signe', 0, A.c); }
  if (V.signe && (V.signe !== A || (A.part != null && !A.lance))) { for (const q of V.j) if (q.nom === 'signe') q.nom = null; if (V.signe !== A) V.signe = null; }

  // ── le jeu est arrêté : chacun à sa façon ──
  if (mort && V.mort !== mort) {
    V.mort = mort;
    for (const j of J) if (!j.gardien && !j.absent && j.i !== M.arret?.tireur && de(V) < 0.6) demander(M, V, j.i, choisir(V, V.j[j.i], A?.places?.[j.i] ? DEVANT_LE_BUT : PAUSE, lasDe(M, j)), 0.35 + 1.8 * de(V));
  } else if (!mort) V.mort = null;
  // … et tant qu'il attend, là ou loin du jeu : un autre geste, un peu plus tard (24/12)
  for (const j of J) {
    const q = V.j[j.i]; if (j.gardien || j.absent) continue;
    const seul = j.mode === 'loco' && Math.hypot(j.v.x, j.v.z) < 0.35 && !j.humeur && j.i !== M.arret?.tireur && (mort || (M.phase === 'jeu' && dist(j.p, b.p) > 11.5 && !j.int?.contenir));
    if (!seul) { q.fige = 0; continue; }
    if (!q.fige) q.puis = Math.max(q.puis, M.t + 0.25 + 1.3 * de(V));
    q.fige += dt;
    if (M.t > q.puis && !q.nom && !q.attend) { q.puis = M.t + 1.8 + 3.4 * de(V); if (de(V) < 0.62) demander(M, V, j.i, choisir(V, q, A?.places?.[j.i] ? DEVANT_LE_BUT : mort ? PAUSE : LOIN_DU_JEU, lasDe(M, j)), 0); }
  }

  for (const j of J) {
    const q = V.j[j.i], s = Math.hypot(j.v.x, j.v.z), db = dist(j.p, b.p), pres = !mort && (p === j || b.recepteur === j.i || db < 3.2);
    if (q.attend && M.t >= q.des) {
      const G = GESTES[q.attend];
      if (!pres && s < G.v && !(G.debout && court(j)) && j.mode === 'loco' && !j.gardien && !j.humeur) { q.nom = q.dernier = q.attend; q.t0 = M.t; q.fin = M.t + G.d; q.c = q.c1; q.attend = null; q.puis = Math.max(q.puis, q.fin + 0.8 + 2 * de(V)); } else if (M.t - q.des > 0.9) q.attend = null;
    }
    if (q.nom && (M.t > q.fin || pres || s > (GESTES[q.nom].fin ?? GESTES[q.nom].v + 1) || (GESTES[q.nom].debout && court(j)) || (!mort && GESTES[q.nom].d > 3 && M.t - q.t0 > 0.5 && db < 9))) q.nom = null;
    regarder(M, V, j, q, p, db);
  }
}

/** Où vont ses yeux : la balle, et de temps en temps ailleurs, une demi-seconde. */
function regarder(M, V, j, q, p, db) {
  const o = q.oeil, b = M.balle; if (j.gardien || j.absent) return;
  if (M.t > o.a && M.t > o.a + o.suite) {
    const s = Math.hypot(j.v.x, j.v.z);
    o.de = LOIN; o.suite = 0.4; o.a = M.t; // (rien à voir : il y repense bientôt)
    let c = null, y = 1.5, d = 0.42 + 0.35 * de(V), suite = 2.2 + 3.4 * de(V);
    if (p === j) {
      // le porteur : celui que son stick désigne, sinon le but qu'il attaque ou un partenaire ; balle bien à lui, personne sur le dos
      if (j.g || j.demande) return;
      const v = M.vus?.[j.e], w = v && v.i >= 0 && M.t - v.t < 0.3 ? M.joueurs[v.i] : null;
      c = w ?? null; d = w ? 0.34 + 0.2 * de(V) : 0.3 + 0.2 * de(V); suite = 0.7 + 0.9 * de(V);
      if (!c) { let bd = 15; for (const k of M.joueurs) if (k.e === j.e && k !== j && !k.absent && !k.gardien) { const D = dist(k.p, j.p), f = ((k.p.x - j.p.x) * Math.sin(j.cap) + (k.p.z - j.p.z) * Math.cos(j.cap)) / (D || 1); if (f > 0.1 && D < bd) { bd = D; c = k; } } }
      if (!c) { o.x = 0; o.z = butDe(1 - j.e); y = 1; c = o; } // (personne devant lui : le but)
    } else if (db > 5 && b.recepteur !== j.i && !b.tir && s < 6.6) {
      let bd = 11; for (const k of M.joueurs) if (k.e !== j.e && k !== p && !k.absent && !k.gardien) { const D = dist(k.p, j.p); if (D < bd) { bd = D; c = k; } }
      if (!c || de(V) < 0.3) { o.x = j.p.x * 0.3; o.z = -butDe(j.e); o.y = 1; c = o; y = 1; }
    }
    if (!c) return;
    o.qui = c === o ? null : c; o.y = y; o.de = M.t; o.a = M.t + d; o.suite = suite;
  }
  // (le jeu vient à lui, il va la toucher : ses yeux reviennent à la balle tout de suite)
  if (M.t < o.a && ((p !== j && (b.recepteur === j.i || db < 3.4 || b.tir)) || (p === j && (j.g || j.demande)))) { o.a = M.t; o.suite = 0.5; }
}

/** Son geste du moment, pour rendu/gestuelle.js : { nom, t0, c }, ou null. */
export const gesteLibre = (V, j) => (V.j[j.i].nom ? V.j[j.i] : null);
/** Ce qu'il regarde ailleurs que la balle ({ x, y, z }), ou null. */
export function ailleurs(V, M, j) {
  const q = V.j[j.i], o = q.oeil; if (!(M.t >= o.de && M.t < o.a)) return null;
  if (o.qui) { q.r.x = o.qui.p.x; q.r.z = o.qui.p.z; } else { q.r.x = o.x; q.r.z = o.z; }
  q.r.y = o.y; return q.r;
}
