// Le défenseur devant une frappe (24/12 : mesuré sur 18 matchs, une frappe sur trois passait à moins d'un mètre d'un adversaire planté devant
// elle, qui la regardait passer, les bras ballants). La jambe du tireur est partie : il voit d'où elle part et vers où, il se trompe un peu,
// et il se jette, juste à temps :
//
//   · le barrage : elle va passer à côté de lui. Appuyé sur une jambe, il lance l'autre en travers de sa route, le pied ouvert, les mains dans
//     le dos, la tête qui se détourne ;
//   · le rempart : elle vient sur lui, ou trop haut pour une jambe. Il se tourne de côté, remonte un genou, rentre la tête et la prend dans
//     le corps.
//
// Rien ne se décide à l'impact : la jambe qu'on voit est là, dans la simulation aussi (jambeContre, lue par balleCorps, contacts.js), la
// balle la touche ou elle passe. Une feinte de frappe le trouve en l'air : c'est le prix.
//
// Un joueur tenu, stick poussé, ne se jette pas tout seul : c'est le bouton du tacle, la balle hors de portée d'un pied (tacles.js, demanderTacle).
//
// (25/12) Une balle qui n'a plus de tireur va parfois au but toute seule : une frappe déviée, repoussée par le poteau, un contrôle raté. Elle n'a
// pas de jambe à lire, seulement une route (filer) : celui qui est à côté tend la sienne, comme devant une frappe. Il s'arrêtait à la regarder entrer.
//
// Les fiches se lisent comme celles des tacles (S : le côté de la jambe qui se lève ; x vers S, z devant ; mètres, secondes, degrés).
import { BALLON, BUT_DL, BUT_H, G, LB, PAS, butDe } from './constantes.js';
import { clamp, enrouler, lancerGeste, libre } from './corps.js';
import { estFrappe } from './gestes.js';
import { REPRISES, estTete } from './reprises.js';
import { tenueEnJeu, vitesseTir } from './tir-choix.js';
import { annoncer, phasePied } from './foulee.js';
import { auPlan, corriger, duDepart, planifier, versDepart } from './figures.js';
import { atan2, cos, hypot, sin } from './maths.js';

const DEG = Math.PI / 180, R = BALLON.R;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

export const CONTRE = {
  loin: [0.55, 5.4],      // m : de la balle à lui, le long de sa route (plus près, c'est un tacle)
  large: 1.5,             // m : de cette route à lui ; au-delà il ne l'aura pas
  corps: 0.24, coude: 0.6, // m : à moins de ça de sa route, c'est son corps qui la prend ; jusque-là aussi quand elle est trop haute pour une jambe
  haut: 0.8,              // m : au-dessus, une jambe debout n'y va plus
  voit: 100 * DEG,        // de part et d'autre de son regard
  lit: [0.09, 0.2],       // s : le temps de voir que la jambe est partie (une frappe vive, de tout près, le prend de vitesse)
  trompe: 6.5 * DEG,      // ce qu'il se trompe sur la direction (l'écart type)
  va: [0.85, 0.22],       // il y va, si souvent : elle passe sur lui ; elle passe à un mètre (il lui arrive de rester planté)
  vite: 4.8,              // m/s : lancé plus vite que ça, il ne se jette pas d'une jambe
  rythme: [0.8, 1.35],    // la fiche, plus lente ou plus vive
  epais: [0.075, 0.13],   // m : la jambe, le pied ouvert au bout
  libre: { v: [1.8, 11], t: 1.3, large: 0.2, garde: 0.8, tourne: 0.16 }, // une balle sans tireur : sa vitesse (m/s), dans combien de temps elle entre (s), à combien du poteau (m), le gardien l'a (m), ce qui en fait une autre balle (rad)
};

export const JETS = {
  barrage: {
    impact: 0.24, engage: 0.07, avance: 0.14, tient: 0.13, pas: 0.34, aise: 0.5, leve: 0.06, rend: 0.2, revient: 0.34,
    vitesse: [[0, 1, 0], [0.1, 0.55, 0.25], [0.24, 0.15, 0.25], [0.4, 0, 0.05], [0.56, 0, 0], [0.8, 0.25, 0.6]],
    cote: [[0, 0]], tourne: [[0, 0], [0.24, 0.8], [0.4, 1]],
    vers: (b) => clamp(b, -40 * DEG, 55 * DEG), // il se tourne vers elle
    fiche: (x, z, y, u, b = (y - R) / 0.69) => ({ // (b : la balle au ras du sol, 0, ou aussi haut que va une jambe, 1 : il s'accroupit moins)
      duree: 0.8, fin: { pied: 'O', phase: 0.1 },
      appuis: { O: [[-1, 0.54, -0.14, 0.02, -12, -6], [0.74, 9, -0.12, 0.2, -4]], S: [[0.5, 0.72, 0.55 * x, 0.12, 22, 0]] },
      passages: { S: [[0.1, 0.2 + 0.26 * x, 0.1, 0.06 + 0.16 * y, 'corps', 26, 12], [0.31, x, z - 0.17, Math.max(0.05, y - 0.08), 'corps', 38, -6], [0.41, 0.88 * x, 0.7 * z, 0.42 * y, 'corps', 30, -4]] },
      haut: [[0, -0.04], [0.1, -0.1 + 0.05 * b], [0.24, -0.1 - 0.07 * u + 0.09 * b], [0.37, -0.12 - 0.04 * u + 0.07 * b], [0.55, -0.16], [0.8, -0.04]],
      ecart: [[0, 0], [0.12, -0.04], [0.24, -0.03], [0.5, 0.05], [0.8, 0]],
      tourneB: [[0, 0], [0.12, -6], [0.24, 16], [0.4, 14], [0.6, -4], [0.8, 0]],
      penche: [[0, 11], [0.1, 9], [0.24, 3], [0.38, 9], [0.55, 18], [0.8, 10]],
      roulis: [[0, 0], [0.1, 3], [0.24, -13 - 14 * y], [0.37, -13 - 8 * y], [0.55, 7], [0.8, 0]],
      epaules: [[0, 0], [0.12, 5], [0.24, -10], [0.4, -8], [0.6, 6], [0.8, 0]],
      bras: { S: [[0, 0, 0, 0], [0.14, -2, -34, -18], [0.42, 0, -34, -18], [0.6, 12, -10, -14], [0.8, 0, 0, 0]], O: [[0, 0, 0, 0], [0.14, 2, -34, -18], [0.42, 4, -34, -18], [0.6, 14, 6, -14], [0.8, 0, 0, 0]] },
      dos: [0.02, 0.2, 0.44, 0.66], // (les mains dans le dos : elles y vont, elles y sont, elles repartent, elles sont rendues)
      detourne: [[0, 0], [0.13, 0.15], [0.24, 1], [0.38, 1], [0.54, 0], [0.8, 0]],
    }),
  },
  rempart: {
    impact: 0.2, engage: 0.07, avance: 0, tient: 0.1, pas: 0.32, aise: 0, leve: 0.03, rend: 0.2, revient: 0.36,
    vitesse: [[0, 1, 0], [0.1, 0.6, 0], [0.24, 0.2, 0], [0.42, 0, 0], [0.58, 0, 0], [0.78, 0.2, 0.7]],
    cote: [[0, 0]], tourne: [[0, 0], [0.05, 0.1], [0.2, 0.94], [0.28, 1], [0.42, 0.98], [0.78, 0.3]],
    vers: (b) => clamp(b - 94 * DEG, -128 * DEG, -40 * DEG), // le côté de la jambe levée face à elle, un peu de dos
    fiche: (x, z, y) => {
      const h = 0.05 * lisse((y - 0.55) / 0.6); // (haute : un petit saut avec)
      return {
        duree: 0.78, fin: { pied: 'S', phase: 0.1 },
        appuis: { O: [[-1, 0.62, -0.1, 0.0, -8, -14]], S: [[0.46, 9, 0.13, 0.1, 6]] },
        passages: { S: [[0.09, 0.13, 0.08, 0.16, 'corps', 4, 24], [0.2, 0.07, 0.2, 0.36, 'corps', -6, 30], [0.32, 0.07, 0.19, 0.33, 'corps', -6, 26]], O: [[0.7, -0.12, 0.06, 0.09, 'corps', -6, 14]] },
        haut: [[0, -0.04], [0.09, -0.12], [0.2, -0.03 + h], [0.32, -0.07 + 0.5 * h], [0.48, -0.14], [0.78, -0.04]],
        ecart: [[0, 0], [0.12, -0.05], [0.3, -0.06], [0.5, 0.02], [0.78, 0]],
        tourneB: [[0, 0], [0.1, -8], [0.24, -10], [0.5, 4], [0.78, 0]],
        penche: [[0, 11], [0.1, 15], [0.2, 22], [0.36, 25], [0.55, 18], [0.78, 10]],
        roulis: [[0, 0], [0.2, -9], [0.34, -8], [0.55, 4], [0.78, 0]],
        epaules: [[0, 0], [0.1, -9], [0.22, -15], [0.4, -10], [0.6, 6], [0.78, 0]],
        bras: { S: [[0, 0, 0, 0], [0.12, -8, 34, 16], [0.22, -14, 44, 30], [0.38, -12, 42, 28], [0.6, 8, 8, -4], [0.78, 0, 0, 0]], O: [[0, 0, 0, 0], [0.12, -6, 40, 18], [0.22, -12, 52, 34], [0.38, -10, 48, 30], [0.6, 10, 4, -4], [0.78, 0, 0, 0]] },
        detourne: [[0, 0], [0.09, 0.2], [0.2, 1], [0.36, 1], [0.52, 0], [0.78, 0]],
      };
    },
  },
};
for (const [nom, N] of Object.entries(JETS)) { N.nom = nom; N.duree = N.vitesse[N.vitesse.length - 1][0]; }

// ─────────────────────────────────────────── la frappe qui part ───────────────────────────────────────────
const L = { de: null, g: null, t: 0, x: 0, y: 0, z: 0, ux: 0, uz: 1, d: 1, v: 20, cy: 0.8 };
/** La frappe que s est en train de donner : dans combien de temps (L.t), d'où, vers où, à quelle vitesse. Faux : il n'y a rien à contrer. */
function lire(m, s) {
  const g = s.g; if (g?.type !== 'frappe' || g.fait || g.impact == null) return false;
  const D = g.donnees, spec = D?.spec, c = spec?._cible;
  if (!c || !estFrappe(spec.type) || spec.type === 'lobFrappe') return false;
  const b = m.balle, t = Math.max(0, (g.impact - g.t) / g.taux);
  L.de = s; L.g = g; L.t = t;
  if (D.rep) { L.x = D.bx; L.y = D.by; L.z = D.bz; }
  else if (s.ct && Math.abs(s.ct.t - m.t - t) < 0.05) { L.x = s.ct.x; L.y = s.ct.y; L.z = s.ct.z; }
  else { L.x = b.p.x + b.v.x * t; L.y = R; L.z = b.p.z + b.v.z * t; }
  L.d = hypot(c.x - L.x, c.z - L.z) || 1; L.ux = (c.x - L.x) / L.d; L.uz = (c.z - L.z) / L.d; L.cy = c.y;
  const p = clamp(spec.pCharge ?? spec.p ?? 0.6, 0, 1);
  L.v = (D.rep && estTete(D.rep) ? 8 + 7 * p : vitesseTir(spec.type, p, !!m.arret, tenueEnJeu(m, spec))) * (D.rep ? REPRISES[D.rep].force : 1);
  return true;
}
/** Une balle sans tireur qui va entrer toute seule dans le but de l'équipe e : la même lecture, prise sur elle. Rend e, ou -1. */
function filer(m) {
  const b = m.balle, F = CONTRE.libre, v = hypot(b.v.x, b.v.z);
  if (b.possesseur != null || b.garde != null || b.recepteur != null || b.filet || v < F.v[0] || v > F.v[1]) return -1;
  const sz = Math.sign(b.v.z), d = (LB - b.p.z * sz), t = d / Math.abs(b.v.z); if (d < 0.25 || !(t < F.t)) return -1;
  const x = b.p.x + b.v.x * t, haut = b.p.y + (b.v.y - 0.5 * G * t) * t; if (Math.abs(x) > BUT_DL + F.large || haut > BUT_H) return -1;
  const e = butDe(0) * sz > 0 ? 0 : 1, k = m.joueurs.find((o) => o.e === e && o.gardien && !o.absent);
  L.de = null; L.t = 0; L.x = b.p.x; L.y = b.p.y; L.z = b.p.z; L.v = v; L.ux = b.v.x / v; L.uz = b.v.z / v; L.d = d / Math.abs(L.uz); L.cy = Math.max(R, haut);
  // (le gardien est dessus : elle est à lui)
  if (k && k.mode !== 'sol') { const px = k.p.x - L.x, pz = k.p.z - L.z, l = px * L.ux + pz * L.uz; if (l > 0 && Math.abs(px * L.uz - pz * L.ux) < F.garde) return -1; }
  // (la même balle, tant que rien ne l'a détournée : on ne la relit pas à chaque pas)
  const N = m._file, h = atan2(L.ux, L.uz); if (!N || N.dernierT !== b.dernierT || Math.abs(enrouler(h - N.h)) > F.tourne || m.t - N.t > 0.1) m._file = { fait: false, libre: true, dernierT: b.dernierT, h, t: m.t }; else { N.h = h; N.t = m.t; }
  L.g = m._file; return e;
}
/** Il se trompe : la même route, tournée de a. */
function tourner(a) { const s = sin(a), c = cos(a), x = L.ux * c + L.uz * s; L.uz = -L.ux * s + L.uz * c; L.ux = x; }
/** La hauteur de la balle à l m de son départ (elle retombe : elle est partie un peu plus haut que la ligne droite). */
const hauteur = (l) => { const t = l / L.v; return Math.max(R, L.y + (L.cy - L.y) * (l / L.d) + 0.5 * G * t * (L.d / L.v - t)); };

const W = { nom: null, T: 0, l: 0, co: 0 };
/** Où elle passera près de lui : à quelle distance de son corps (W.co, à gauche de la route si positif), quand (W.T), et ce qu'il peut faire (W.nom). */
function situer(o) {
  const px = o.p.x - L.x, pz = o.p.z - L.z; let l = px * L.ux + pz * L.uz;
  W.nom = null; if (l < CONTRE.loin[0] || l > CONTRE.loin[1] || l > L.d - 0.4) return false;
  // (lui, le temps qu'elle arrive : sa course le porte encore un peu, il se plante)
  const t = Math.min(0.3, L.t + l / L.v), k = 0.55 * t; l += (o.v.x * L.ux + o.v.z * L.uz) * k;
  W.co = (px + o.v.x * k) * L.uz - (pz + o.v.z * k) * L.ux; W.l = l; W.T = L.t + Math.max(0, l - 0.14) / L.v;
  const e = Math.abs(W.co), y = hauteur(l); if (e > CONTRE.large) return false;
  W.nom = e < CONTRE.corps && y < 1.9 ? 'rempart' : y < CONTRE.haut ? 'barrage' : e < CONTRE.coude && y < 1.9 ? 'rempart' : null;
  return true;
}
/** La balle est-elle devant ses yeux ? */
const voit = (o) => Math.abs(enrouler(atan2(L.x - o.p.x, L.z - o.p.z) - o.cap)) < CONTRE.voit;

// ─────────────────────────────────────────── il se jette ───────────────────────────────────────────
const A = { x: 0, z: 0, cap: 0 }, B = { x: 0, z: 0 }, Q = { x: 0, y: 0, z: 0, ex: 0, ez: 0 };
/** Vu du corps à l'instant du contact : où passe la balle (un peu devant lui), ce qui revient à la jambe (Q.x, Q.z) et au corps (Q.ex, Q.ez). */
function viser(D, pas) {
  const N = D.N; auPlan(D.plan, N.impact, A); duDepart(D, A.x, A.z, B);
  const l = Math.max(0.2, (B.x - L.x) * L.ux + (B.z - L.z) * L.uz - N.avance);
  versDepart(D, L.x + L.ux * l, L.z + L.uz * l, B);
  const dx = B.x - A.x, dz = B.z - A.z, s = sin(A.cap), c = cos(A.cap); let x = c * dx - s * dz, z = s * dx + c * dz;
  Q.y = hauteur(l);
  // (le corps va vers elle ; la jambe fait le reste, jusqu'où elle va : plus loin quand elle est plus haute)
  const r = hypot(x, z) || 1, e = clamp(N.aise ? (r - N.aise) * 0.7 : r, 0, pas), max = N.aise ? clamp(0.72 + 0.4 * (Q.y - R), 0.72, 0.9) : 0;
  const ex = (x / r) * e, ez = (z / r) * e; x -= ex; z -= ez;
  const q = hypot(x, z) || 1, a = clamp(atan2(x, z), -10 * DEG, 104 * DEG), f = Math.min(q, max); Q.x = f * sin(a); Q.z = f * cos(a);
  Q.ex = c * ex + s * ez; Q.ez = c * ez - s * ex;
  return Q;
}
/** Il se jette : N, la fiche ; T, dans combien de temps la balle est à sa hauteur. */
function jeter(m, o, N, T) {
  const taux = clamp(N.impact / Math.max(0.05, T), CONTRE.rythme[0], CONTRE.rythme[1]), h0 = o.cap, sn = sin(h0), cs = cos(h0), vl = (o.v.x * cs - o.v.z * sn) / taux, vz = (o.v.x * sn + o.v.z * cs) / taux;
  // (de quel côté elle passe : la jambe de ce côté-là ; de dos, l'autre genou, tourné vers elle)
  const lat = -W.co * (L.uz * cs + L.ux * sn), g = Math.abs(lat) > 0.08 ? Math.sign(lat) : phasePied(o.phase, 0) > phasePied(o.phase, 1) ? 1 : -1, c = N.aise ? g : -g;
  const D = { N, F: null, nom: N.nom, c, x0: o.p.x, z0: o.p.z, h0, s0: Math.max(0, vz), vx: c * vl, vz, out: 0, rattrape: [], plan: null, dcap: 0, k: 0, dit: N.aise ? 0 : -1, perdu: null, but: { x: 0, y: R, z: 0 }, pied: { x: 0, y: 0, z: 0 }, commande: 'contre', coup: L.g, trompe: 0, touche: null };
  D.out = N.vers(c * enrouler(atan2(L.x - o.p.x, L.z - o.p.z) - h0)); D.plan = planifier(N, D);
  const q = viser(D, N.pas); D.rattrape.push([0, N.impact, q.ex, q.ez]); corriger(D.plan, 0, N.impact, q.ex, q.ez);
  D.F = { ...N.fiche(q.x, q.z, clamp(q.y, R, CONTRE.haut), clamp((hypot(q.x, q.z) - 0.4) / 0.4, 0, 1)), nom: N.nom, vitesse: N.vitesse, cote: N.cote, tourne: N.tourne, portee: 2.6, regard: 9, touches: N.aise ? [{ t: N.impact, pied: 'S', surface: 'interieur', ici: [q.x, q.z], tient: 0.022, v: [0, 0, 1] }] : [] };
  placer(o, D, q, 0);
  o.tp = null; o.prepa = null; o.pont = null; o.demande = null; o.vise = null; o.file = o.apres = null; o.chasse = 0;
  lancerGeste(o, N.nom, { type: 'contre', taux, fin: D.F.duree, impact: N.impact, donnees: D });
  m.ev('jette', { j: o.i, de: L.de?.i ?? null, nom: N.nom });
  return D;
}
/** L'endroit que vise son pied, dans le monde (D.but : la balle ; D.pied : lui, juste derrière elle). */
function placer(o, D, q, t) {
  auPlan(D.plan, D.N.impact, A); const s = sin(A.cap), c = cos(A.cap); duDepart(D, A.x + c * q.x + s * q.z, A.z - s * q.x + c * q.z, B);
  auPlan(D.plan, t, A); const bx = B.x, bz = B.z; duDepart(D, A.x, A.z, B); // (un autre joueur a pu retenir le corps)
  D.but.x = bx + o.p.x - B.x; D.but.z = bz + o.p.z - B.z; D.but.y = clamp(q.y, R, CONTRE.haut);
  D.pied.x = D.but.x + L.ux * (R + 0.03); D.pied.z = D.but.z + L.uz * (R + 0.03); D.pied.y = D.but.y; D.ux = L.ux; D.uz = L.uz;
}

/** À chaque pas du jeu, avant les gestes : ceux qui sont devant une frappe qui part se placent, puis se jettent. */
export function pasContres(m) {
  if (m.duel) return;
  for (let i = 0; i <= m.joueurs.length; i++) {
    const s = m.joueurs[i] ?? null, chez = s ? 1 - s.e : filer(m); // (le dernier tour : la balle sans tireur, et ceux dont elle menace le but)
    if (s ? s.absent || !lire(m, s) : chez < 0) continue;
    const ux = L.ux, uz = L.uz, coup = L.g;
    for (const o of m.joueurs) {
      if (o.e !== chez || o.absent || o.gardien || !libre(o) || o.ep || o.demande || o.plante > 0.08) continue;
      const main = m.humains[o.e] && m.controle[o.e] === o.i; // (tenu, stick poussé : c'est à lui d'appuyer ; il se jette tout seul s'il est en garde)
      if (main && !m.mainLibre?.[o.e] && !o.int?.contenir) continue;
      let K = o._ctr;
      if (K?.g !== coup) {
        const N = 0.5 + 0.5 * (m.force?.[o.e] ?? 1), D = m.rng.duels; // (son niveau : il voit plus tôt, il se trompe moins)
        K = o._ctr = { g: coup, t: m.t + CONTRE.lit[0] + (CONTRE.lit[1] - CONTRE.lit[0]) * D.u() / N, a: (D.normal() * CONTRE.trompe * o.k.suit) / N, u: D.u(), va: null };
      }
      if (K.va === false || m.t < K.t) continue;
      L.ux = ux; L.uz = uz; tourner(K.a);
      if (!situer(o) || !W.nom || !voit(o)) continue;
      K.va ??= !!coup.libre || K.u < CONTRE.va[0] + (CONTRE.va[1] - CONTRE.va[0]) * lisse((Math.abs(W.co) - 0.2) / 0.8);
      if (!K.va) continue;
      const N = JETS[W.nom], v = hypot(o.v.x, o.v.z);
      if (W.T < 0.1 || (v > CONTRE.vite && W.nom === 'barrage')) { K.va = W.T >= 0.1; continue; } // (trop tard ; ou lancé trop vite pour l'instant)
      if (W.T <= N.impact / 0.95 + PAS) { jeter(m, o, N, W.T).trompe = K.a; continue; }
      // (il a encore un instant : il glisse vers la route de la balle, de face, sur ses appuis)
      if (!main || m.mainLibre?.[o.e]) {
        const it = o.int, c = -Math.sign(W.co), e = Math.abs(W.co);
        it.dx = c * L.uz; it.dz = -c * L.ux; it.allure = clamp((e - 0.1) / 0.4, 0, 1); it.sprint = 0; it.contenir = true; it.regard = m.balle.p; it.action = null; it.tire = false;
      }
    }
  }
}

/**
 * Un tacle demandé, la balle hors de portée d'un pied : un adversaire frappe, il se jette devant. Celui qu'une main dirige y va aussitôt, et
 * juste ; les autres comme plus haut, s'ils l'ont vu partir et s'ils y vont. Faux : il n'y a rien à contrer.
 */
export function contrer(m, j) {
  if (hypot(m.balle.p.x - j.p.x, m.balle.p.z - j.p.z) < 1.05) return false;
  const main = m.humains[j.e] && m.controle[j.e] === j.i, K = j._ctr;
  for (const s of m.joueurs) {
    if (s.e === j.e || s.absent || !lire(m, s) || (!main && (K?.g !== s.g || !K.va || m.t < K.t))) continue;
    if (!main) tourner(K.a);
    if (!situer(j) || !W.nom || !voit(j) || W.T < 0.06) continue;
    jeter(m, j, JETS[W.nom], W.T).trompe = main ? 0 : K.a; return true;
  }
  return false;
}

/** Pendant le geste, une fois le corps avancé d'un pas : tant que la jambe n'est pas partie il règle encore ; puis l'annonce au rendu. */
export function pasContre(m, j) {
  const g = j.g, D = g.donnees, N = D.N, h = (N.impact - g.t) / g.taux;
  if (!g.fait) {
    const seule = !!D.coup.libre, de = h > N.engage && !D.coup.fait && !seule ? m.joueurs.find((o) => o.g === D.coup) : null;
    if (h > N.engage && (seule ? filer(m) === j.e && L.g === D.coup : de && lire(m, de))) {
      tourner(D.trompe); let deja = 0; for (const k of D.rattrape) deja += hypot(k[2], k[3]);
      const q = viser(D, Math.max(0, N.pas - deja));
      if (hypot(q.ex, q.ez) > 0.02) { D.rattrape.push([g.t, N.impact, q.ex, q.ez]); corriger(D.plan, g.t, N.impact, q.ex, q.ez); }
      placer(j, D, q, g.t);
    }
    if (h <= PAS / 2) { g.fait = true; g.impactAge = g.age; g.finApresImpact = null; }
  }
  // (au rendu : son pied est là où elle passe, à l'instant où elle passe ; ensuite il ne la suit pas, il finit son geste)
  if (N.aise && g.t < N.impact + 0.03) {
    annoncer(j, m.t + Math.max(0, h), D.c > 0 ? 0 : 1, 'interieur', D.but.x, D.but.y, D.but.z, -D.ux, -D.uz, -D.ux * 3, -D.uz * 3);
    j.ct.tient = 0.022;
  }
}

// ─────────────────────────────────────────── la jambe, pour la balle ───────────────────────────────────────────
const J = { x: 0, y: 0, z: 0, r: 0, qx: 0, qy: 0, qz: 0, e: 0 };
/**
 * La balle touche-t-elle la jambe levée, pendant ce pas ? Le point de l'axe de la jambe (J.x, J.y, J.z), son épaisseur (J.r) et la place de la
 * balle quand elle l'a touchée (J.qx…) ; null : non. (À 30 m/s elle avance de 25 cm par pas : on la suit en quatre fois.)
 */
export function jambeContre(j, b) {
  const g = j.g, D = g.donnees, N = D.N, t = g.t, k = t < N.impact + N.tient ? lisse((t - N.leve) / (N.impact - N.leve)) : 1 - lisse((t - N.impact - N.tient) / N.rend);
  if (k < 0.15) return null;
  const sn = sin(j.cap), cs = cos(j.cap), c = D.c; let hx, hy, hz, fx, fy, fz, r1;
  if (N.aise) {
    // de la hanche au pied, lancé là où elle passe
    hx = j.p.x + c * 0.1 * cs; hz = j.p.z - c * 0.1 * sn; hy = 0.84 - 0.1 * k;
    const x0 = j.p.x + c * 0.13 * cs + 0.05 * sn, z0 = j.p.z - c * 0.13 * sn + 0.05 * cs;
    fx = x0 + (D.pied.x - x0) * k; fz = z0 + (D.pied.z - z0) * k; fy = 0.08 + (D.pied.y - 0.08) * k; r1 = CONTRE.epais[1];
  } else {
    // du genou remonté au pied
    hx = j.p.x + c * 0.08 * cs + 0.36 * k * sn; hz = j.p.z - c * 0.08 * sn + 0.36 * k * cs; hy = 0.5 + 0.26 * k;
    fx = j.p.x + c * 0.07 * cs + 0.18 * k * sn; fz = j.p.z - c * 0.07 * sn + 0.18 * k * cs; fy = 0.08 + 0.28 * k; r1 = 0.1;
  }
  const ex = fx - hx, ey = fy - hy, ez = fz - hz, L2 = ex * ex + ey * ey + ez * ez || 1;
  for (let i = 3; i >= 0; i--) {
    const x = b.p.x - (b.v.x * PAS * i) / 4, y = b.p.y - (b.v.y * PAS * i) / 4, z = b.p.z - (b.v.z * PAS * i) / 4, w = clamp(((x - hx) * ex + (y - hy) * ey + (z - hz) * ez) / L2, 0, 1);
    const r = w > 0.86 || !N.aise ? r1 : CONTRE.epais[0], px = hx + ex * w, py = hy + ey * w, pz = hz + ez * w, d = hypot(x - px, y - py, z - pz);
    if (d < r + R && d > 1e-6) { J.x = px; J.y = py; J.z = pz; J.r = r; J.qx = x; J.qy = y; J.qz = z; J.e = d - r; return J; }
  }
  return null;
}
