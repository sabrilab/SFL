// Le coup de sifflet final (23/12, Bola : « une grosse passe globale de naturalité, d'humain », « des animations similaires à FC Mobile et
// à FIFA 27 »). Avant, l'image passait du jeu au tableau du score à l'instant du sifflet : on ne voyait personne gagner, ni perdre.
//
// Maintenant, trois plans (m.final, avancé par monde.js pendant la phase « fin »), que match.js filme :
//   tele    la caméra de la télé. Tout le monde s'arrête : les bras des gagnants se lèvent, les battus baissent la tête ;
//   fete    la vedette (ton joueur si tu gagnes, sinon celui de leur dernier but) part, et les siens la rejoignent : la fête du but,
//           en plus court (sim/fete.js, finale) ;
//   check   pendant ce temps, un gagnant est allé voir un battu (ton joueur, si c'est lui) : la main qui claque, l'épaule contre
//           l'épaule, deux tapes dans le dos (rendu/gestuelle.js, check).
// Un match nul ne se fête pas : ils se retrouvent deux par deux, et la télé montre ton joueur.
// Puis c'est fini : le score (match.js). Un toucher y va tout de suite. Derrière le tableau, ils se séparent et soufflent ; ton joueur reste
// debout, c'est lui que le salon montre. Dans la rue, les gestes sur place d'avant (monde.js).
//
// m.final : { e (les gagnants ; -1 : nul), t, plan, tP (depuis son début), fini, tF (depuis la fin), apres, paires }. Un couple : { a (celui
// qu'on montre), b, x, z, h (où, et de a vers b), cx, cz, cote (la caméra), etape (0 : ils viennent ; 1 : le check ; 2 : fait), t1, … }.
// j.check : son couple ; j.yeux : ce qu'il regarde (rendu/etat.js) ; j.serreQui : contre qui il peut se serrer (contacts.js, demeler).
//
// Pur : ni three, ni DOM ; les maths de maths.js (en ligne, les deux appareils voient la même fin).
import { BX, CORPS, LB, PAS, TERRAIN } from './constantes.js';
import { clamp, enrouler } from './corps.js';
import { ecart, ecarter, tientLa } from './coupe.js';
import { fermerFete, ouvrirFete } from './fete.js';
import { courbe } from './figures.js';
import { aller, contourner } from './ia.js';
import { LIEUX } from './lieux.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180;

/** Les réglages (s, m, m/s). */
export const FINAL = {
  tele: 0.95,        // la caméra de la télé, après le sifflet
  tient: 2,          // la vedette a fini sa course : ce que dure encore son plan
  attend: 1.4,       // au plus, le temps que les deux du check soient là
  montre: 2.3,       // le plan du check, depuis les mains qui partent
  tend: 1.34,        // les mains partent à cette distance l'un de l'autre
  dure: 2.45,        // des mains qui partent à celles qui se lâchent
  max: 11,           // quoi qu'il arrive, le score
  cache: 0.36,       // la fin : le volet couvre l'image (match.js), chacun reprend sa place dessous
  passe: 0.5, attendE: 3.4, // on peut passer à partir de là ; l'adversaire humain des gagnants attend un peu plus
  d: 3.05, h: 1.28,  // la caméra du check
};
/** D'un corps à l'autre pendant le check : la distance (la première est celle où ils en sont), et de combien l'autre passe à droite. */
const APPROCHE = [[0, 1.3], [0.42, 0.9], [0.95, 0.44], [1.7, 0.44], [2.45, 0.98]], DECALE = [[0.4, 0], [0.95, 0.21], [1.7, 0.21], [2.3, 0]];
/** Le soleil des lieux en plein air (lieux.js), vu d'en haut (rendu/lumiere.js) : un visage tourné par là est éclairé. */
const SOLEIL = { x: 0.56, z: -0.83 };

/** La place où joue l'humain de l'équipe e (la fiche 4 de son effectif). */
const placeMoi = (m, e) => { const k = m.effectif?.[e]?.place.indexOf(4) ?? 4; return e * 5 + (k >= 0 && k < 5 ? k : 4); };
const deChamp = (j) => !!j && !j.gardien && !j.absent;
const surPieds = (j) => j.mode === 'loco' || j.mode === 'frein';
const humeur = (m, j, nom, c = 1, i = null) => { if (j.humeur?.nom !== nom || j.humeur.i !== i) j.humeur = nom ? { nom, t0: m.t, c, i } : null; };
const regarder = (j, x, y, z) => { const Y = (j.yeux ??= { x: 0, y: 0, z: 0 }); Y.x = x; Y.y = y; Y.z = z; };

/** Celui que la télé montre chez les gagnants : ton joueur, sinon le dernier à avoir marqué, sinon le plus près du milieu. */
function vedette(m, e) {
  const moi = m.joueurs[placeMoi(m, e)], but = m.marque[e] != null ? m.joueurs[m.marque[e]] : null;
  if (m.humains[e] && deChamp(moi)) return moi;
  if (deChamp(but)) return but;
  let q = null; for (const j of m.joueurs) if (j.e === e && deChamp(j) && (!q || hypot(j.p.x, j.p.z) < hypot(q.p.x, q.p.z))) q = j;
  return q;
}

/** Fin du match : gagne, l'équipe qui a gagné (-1 : personne). Rend m.final, ou null s'il n'y a pas la place (la rue). */
export function ouvrirFinal(m, gagne) {
  if (TERRAIN.cle === 'rue') return null;
  const T = (m.final = { e: gagne, t: 0, plan: 'tele', tP: 0, fini: false, tF: 0, apres: false, paires: null }), V = gagne >= 0 ? vedette(m, gagne) : null;
  if (V) ouvrirFete(m, V, true);
  else for (const j of m.joueurs) if (deChamp(j)) j.humeur = { nom: m.rng.fetes.u() < 0.7 ? 'souffle' : 'hanches', t0: m.t + 0.15 + 0.5 * m.rng.fetes.u(), c: j.i % 2 ? 1 : -1, i: null };
  return T;
}

/** Où ils se retrouvent, et d'où on les voit : l'endroit et le côté les moins gênés. */
function placer(m, T, P) {
  const F = m.fete, A = m.joueurs[P.a], B = m.joueurs[P.b], nul = T.e < 0, dehors = !!LIEUX[m.terrain]?.soleil;
  // (le battu ne bouge presque pas, on vient à lui ; à égalité, chacun fait la moitié du chemin)
  const x0 = nul ? (A.p.x + B.p.x) / 2 : A.p.x + 0.3 * A.v.x, z0 = nul ? (A.p.z + B.p.z) / 2 : A.p.z + 0.3 * A.v.z;
  let mieux = Infinity;
  for (let k = 0; k < 49; k++) {
    const r = k ? 1.6 * Math.ceil(k / 12) : 0, q = (k % 12) * 30 * DEG, x = x0 + sin(q) * r, z = z0 + cos(q) * r;
    if (Math.abs(x) > BX - 2.4 || Math.abs(z) > LB - 2.2) continue;
    const ax = A.p.x - x, az = A.p.z - z, la = hypot(ax, az), bx = B.p.x - x, bz = B.p.z - z, lb = hypot(bx, bz) || 1;
    let c0 = (nul ? 0.1 : 0.2) * la + 0.1 * lb;
    // (loin de la fête et de sa caméra, et des autres couples)
    if (F) { if (hypot(x - F.fx, z - F.fz) < 4.4) continue; c0 += 0.8 * clamp((1.6 - ecart(F.cx, F.cz, F.fx, F.fz, x, z)) / 1.2, 0, 1); }
    if (T.paires.some((Q) => hypot(x - Q.x, z - Q.z) < 2.8)) continue;
    for (const Q of T.paires) c0 += 0.9 * clamp((1.7 - ecart(Q.cx, Q.cz, Q.x, Q.z, x, z)) / 1.2, 0, 1);
    for (const o of m.joueurs) if (o !== A && o !== B && !o.absent && !o.check) c0 += 0.4 * clamp((1.6 - hypot(o.p.x - x, o.p.z - z)) / 1, 0, 1);
    if (c0 >= mieux) continue;
    const s = la > 0.4 ? 1 / la : 0, h = atan2(bx / lb - ax * s, bz / lb - az * s);
    // (de trois quarts, devant celui qu'on montre et à sa gauche : sa tête passe à droite de l'autre, on voit son visage par-dessus son épaule)
    for (const g of [1, -1]) for (const a of [38, 48, 58]) {
      const b = h + g * a * DEG, vx = sin(b), vz = cos(b), cx = x + vx * FINAL.d, cz = z + vz * FINAL.d;
      if (!tientLa(cx, cz)) continue;
      let c = c0 + (g < 0 ? 0.5 : 0) + 0.12 * m.rng.fetes.u() + (F ? 1.2 * clamp((1.9 - ecart(cx, cz, x, z, F.fx, F.fz)) / 0.8, 0, 1) : 0);
      for (const o of m.joueurs) if (o !== A && o !== B && !o.absent) c += 0.8 * clamp((1.3 - ecart(cx, cz, x, z, o.p.x, o.p.z)) / 0.8, 0, 1);
      if (dehors) c += 0.4 * (0.5 - 0.5 * (vx * SOLEIL.x + vz * SOLEIL.z));
      if (c < mieux) { mieux = c; P.x = x; P.z = z; P.h = h; P.cx = cx; P.cz = cz; P.cote = -g; } // (elle tourne vers son visage)
    }
  }
  return mieux < Infinity;
}

/** Qui se retrouve. Un gagnant va voir un battu ; à égalité, tous, deux par deux. Le premier couple est celui qu'on montre. */
function apparier(m, T) {
  const F = m.fete, e = T.e >= 0 ? 1 - T.e : m.humains[0] || !m.humains[1] ? 0 : 1, A = [], B = [], moi = m.joueurs[placeMoi(m, e)];
  for (const o of m.joueurs) if (deChamp(o) && o.i !== F?.j) (o.e === e ? A : B).push(o);
  T.paires = [];
  while (A.length && B.length && T.paires.length < (T.e >= 0 ? 1 : 4)) {
    let q = null, w = null, mieux = Infinity;
    for (const a of A) {
      if (!T.paires.length && m.humains[e] && a !== moi && A.includes(moi)) continue;
      // (un battu trop près de ceux qui fêtent aurait à marcher : un autre)
      const pres = F ? 0.8 * clamp(5 - hypot(a.p.x - F.fx, a.p.z - F.fz), 0, 5) : 0;
      for (const b of B) { const c = hypot(a.p.x - b.p.x, a.p.z - b.p.z) + pres; if (c < mieux) { mieux = c; q = a; w = b; } }
    }
    const n = T.paires.length, P = { a: q.i, b: w.i, x: 0, z: 0, h: 0, cx: 0, cz: 0, cote: 1, etape: 0, t1: 0, ux: 0, uz: 0, mx: 0, mz: 0, part: T.t + 0.5 * n + 0.3 * m.rng.fetes.u() };
    A.splice(A.indexOf(q), 1); B.splice(B.indexOf(w), 1);
    if (!placer(m, T, P)) continue;
    q.check = w.check = P; T.paires.push(P);
    // (celui-là n'ira pas fêter)
    if (F?.copains) F.copains = F.copains.filter((C) => C.i !== w.i);
  }
}

/** Il va à (x, z), à v m/s, en contournant les autres. */
function va(m, j, x, z, v) { aller(j, j.int, x, z, v); if (hypot(x - j.p.x, z - j.p.z) > 2.4) contourner(m, j, j.int); }

/** Un pas d'un couple. montre : c'est lui qu'on filme, il attend l'image pour se toucher la main. */
function pasCouple(m, T, P, montre) {
  const A = m.joueurs[P.a], B = m.joueurs[P.b], dx = B.p.x - A.p.x, dz = B.p.z - A.p.z, d = hypot(dx, dz) || 1e-6, nul = T.e < 0, F = m.fete;
  if (P.etape === 0) {
    if (T.t < P.part) { A.int.regard = B.p; B.int.regard = A.p; return; }
    const pret = !montre || (T.plan === 'check' && T.tP > 0.2), k = pret ? 0.42 : 1, ux = sin(P.h), uz = cos(P.h);
    // (il arrive quand la caméra arrive ; l'autre fait les derniers pas)
    const reste = F ? Math.max(0.5, F.tFin + FINAL.tient - 0.3 - F.t) : 0, dB = hypot(P.x + ux * k - B.p.x, P.z + uz * k - B.p.z);
    if (surPieds(A)) va(m, A, P.x - ux * k, P.z - uz * k, nul ? 2 : 1.35);
    if (surPieds(B)) va(m, B, P.x + ux * k, P.z + uz * k, nul ? 2 : pret ? 1.7 : clamp(dB / reste, 1.4, 4.6));
    A.int.regard = B.p; B.int.regard = A.p;
    // (le battu regarde l'herbe, puis lève les yeux ; il se redresse)
    if (nul || d < 3.6) { regarder(A, B.p.x, 1.6, B.p.z); if (nul || d < 2.8) humeur(m, A, null); } else regarder(A, A.p.x + 1.7 * sin(A.cap), 0, A.p.z + 1.7 * cos(A.cap));
    regarder(B, A.p.x, 1.55, A.p.z); humeur(m, B, null);
    const face = (j, s) => Math.abs(enrouler(atan2(s * dx, s * dz) - j.cap)) < 0.6;
    if (pret && d < FINAL.tend && surPieds(A) && surPieds(B) && face(A, 1) && face(B, -1)) {
      P.etape = 1; P.t1 = m.t; P.ux = dx / d; P.uz = dz / d; P.mx = (A.p.x + B.p.x) / 2; P.mz = (A.p.z + B.p.z) / 2; P.d0 = d;
      A.serre = B.serre = 0.24; A.serreQui = B.i; B.serreQui = A.i;
      humeur(m, A, 'check', -1, B.i); humeur(m, B, 'check', -1, A.i); m.ev('check', { a: A.i, b: B.i });
    }
    return;
  }
  if (P.etape === 1) {
    const t = m.t - P.t1, D = courbe(APPROCHE, t) + (P.d0 - APPROCHE[0][1]) * clamp(1 - t / 0.42, 0, 1), C = courbe(DECALE, t);
    // (l'autre, devant et un peu à droite : pour les deux ; chacun face à l'autre, droit devant lui)
    const ex = (D * P.ux - C * P.uz) / 2, ez = (D * P.uz + C * P.ux) / 2;
    for (const [j, o, s] of [[A, B, 1], [B, A, -1]]) {
      const it = j.int, x = P.mx - s * ex - j.p.x, z = P.mz - s * ez - j.p.z, l = hypot(x, z);
      if (l > 0.012) { it.dx = x / l; it.dz = z / l; it.allure = clamp(5.5 * l, 0, 1.3) / CORPS.vTrot; }
      const R = (j.face ??= { x: 0, y: 0, z: 0 }); R.x = j.p.x + s * P.ux * 4; R.z = j.p.z + s * P.uz * 4; it.regard = R;
      regarder(j, o.p.x, 1.6, o.p.z);
    }
    if (t < FINAL.dure) return;
    P.etape = 2;
    for (const j of [A, B]) { j.check = null; j.serre = null; j.serreQui = null; j.yeux = null; humeur(m, j, null); }
  }
}

/**
 * Le score est affiché. Ton joueur reste là, debout, seul au salon (match.js) : les bras croisés s'il a gagné, les mains sur les hanches
 * sinon ; derrière le tableau d'une démonstration, ou sur la table, les autres se séparent et marchent.
 */
function apres(m, T) {
  for (const j of m.joueurs) {
    if (!deChamp(j) || !surPieds(j)) continue;
    if (m.humains[j.e] && j.i === placeMoi(m, j.e)) { humeur(m, j, j.e === T.e ? 'bras' : 'souffle'); j.int.regard = null; continue; }
    const U = (j._apres ??= { t: 0, x: 0, z: 0 });
    if (U.t <= 0) { const a = (j.i * 72 + 50 * m.rng.fetes.u()) * DEG + (j.e ? 0.6 : 0), r = 2.4 + 2.6 * m.rng.fetes.u(); U.x = sin(a) * r; U.z = cos(a) * r * 1.3; U.t = 5 + 5 * m.rng.fetes.u(); }
    U.t -= PAS;
    va(m, j, U.x, U.z, 1.3); j.int.regard = null;
    humeur(m, j, j.e === T.e && T.tF < 5 ? 'applaudit' : j.i % 3 ? 'souffle' : null, j.i % 2 ? 1 : -1);
  }
}

function changer(T, plan) { T.plan = plan; T.tP = 0; }
/** Un pas du coup de sifflet final (monde.js, phase « fin », après pasFete) : les couples, et le plan suivant. */
export function pasFinal(m) {
  const T = m.final; if (!T) return;
  const F = m.fete;
  T.t += PAS; T.tP += PAS;
  if (T.fini) T.tF += PAS;
  if (T.apres) { apres(m, T); return; }
  if (T.fini && T.tF >= FINAL.cache) {
    // (le volet couvre l'image : la vedette se relève, les couples se séparent)
    T.apres = true;
    if (F) for (const V of m.joueurs) if (V.g?.type === 'fete' && V.g.donnees?.fete) { V.g = null; V.mode = 'loco'; }
    fermerFete(m);
    for (const j of m.joueurs) { j.check = null; j.yeux = null; j.serreQui = null; }
    return;
  }
  if (!T.paires && (F ? F.etape >= 1 : T.t > 0.75)) apparier(m, T);
  if (T.paires) T.paires.forEach((P, k) => pasCouple(m, T, P, k === 0));
  const P = T.paires?.[0], A = P ? m.joueurs[P.a] : null, B = P ? m.joueurs[P.b] : null, d = P ? hypot(A.p.x - B.p.x, A.p.z - B.p.z) : 99;
  // (personne ne passe entre la caméra du check et eux)
  if (P && P.etape < 2 && (T.plan === 'check' || (F && F.t > F.tFin + 0.6))) for (const o of m.joueurs) if (deChamp(o) && o.check !== P && o.i !== F?.j && !F?.copains?.some((C) => C.i === o.i)) ecarter(o, P.cx, P.cz, P);
  if (T.fini) return;
  if (T.plan === 'tele') { if (T.tP >= FINAL.tele && (F ? F.etape >= 1 : P ? d < 3.6 || T.tP > 2.6 : T.tP > 2)) { if (F || P) changer(T, F ? 'fete' : 'check'); else T.fini = true; } }
  else if (T.plan === 'fete') {
    if (F.etape === 3 ? F.tE > FINAL.tient : F.t > 7) { if (P && d < 2.9 && surPieds(A) && surPieds(B)) changer(T, 'check'); else if (!P || F.etape !== 3 || F.tE > FINAL.tient + FINAL.attend) T.fini = true; }
  } else if (P.etape === 2 || (P.etape === 1 && m.t - P.t1 > FINAL.montre) || (P.etape === 0 && T.tP > 2.6)) T.fini = true;
  if (T.t > FINAL.max) T.fini = true;
}

/** L'humain de l'équipe e en a assez vu (sim/effectif.js, ordonner) : le score. */
export function passerFinal(m, e) { const T = m.final; if (T && T.t >= (T.e < 0 || e === T.e || !m.humains[T.e] ? FINAL.passe : FINAL.attendE)) T.fini = true; }

/** Un autre match : plus rien de la fin. */
export function fermerFinal(m) {
  if (!m.final) return;
  m.final = null; for (const j of m.joueurs) { j.check = null; j.yeux = null; j.serreQui = null; j._apres = null; }
}
