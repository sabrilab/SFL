// L'épaule contre l'épaule (22/12, Bola : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta dans la dynamique et le
// rig »). Avant, deux joueurs lancés côte à côte se repoussaient comme deux aimants : un écart, un bras au travers de l'autre, et c'était
// fini. Maintenant, deux corps qui s'appuient l'un sur l'autre :
//
//   · ils se prennent quand ils courent côte à côte dans le même sens, près de la balle, et que l'un au moins le veut (la touche
//     « épaule », un défenseur qui revient à sa hauteur, deux joueurs sur la même balle) ; tant que ça dure, ils restent épaule contre épaule ;
//   · chacun pousse de son poids, de son avance (celui qui a l'épaule devant l'emporte) et de son cœur du moment ; la course des
//     deux dévie vers celui qui plie ;
//   · quand l'un cède, il est bousculé : écarté d'un pas, ralenti, une demi-seconde pour se remettre, sans tomber ; la balle, si
//     elle était à lui, roule devant l'autre ; celui qui passe l'épaule devant a gagné sa place, l'autre bute contre lui et reste derrière ;
//   · le stick poussé à l'opposé suffit à se dégager : le duel ne prend jamais la main.
//
// Le dessin (rendu/duels.js) lit j.ep, le duel vu de lui : { o (l'autre), c (1 : l'autre est à sa gauche, -1 à sa droite), q (ce qu'il
// gagne, -1 → 1), av (de combien il est devant, m), t (s) }, et j.bousc, bousculé : { t (l'heure), x, z (vers où), f (0 → 1) }.
//
// Pur : ni three, ni DOM ; un tirage par duel, dans le flux « contacts ».
import { cos, hypot, sin } from './maths.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** Les réglages (m, s, m/s). */
export const EPAULE = {
  entre: 0.98, lache: 1.2,         // ils se prennent à moins de tant l'un de l'autre, se lâchent à plus de tant
  meme: 0.8, cote: 0.55, allure: 2, // dans le même sens (cosinus), côte à côte (l'un devant l'autre de tant au plus), à la même allure (à tant près)
  vite: 2.8, balle: 5,             // lancés, et à moins de tant de la balle
  engage: 1.05,                    // ce qu'il faut de volonté à eux deux (la touche ou la charge 1, courir à la balle 0,6, la porter 0,5)
  ecart: 0.74, serre: 26, va: 1.7, // d'un corps à l'autre pendant le duel, ce que chacun y met au plus (m/s²), et à quelle vitesse ils se rejoignent
  touche: 0.12,                    // leurs épaules se touchent à moins de l'écart et de tant : là, ils poussent
  frotte: 4.5, passe: 0.64,        // celui qui va plus vite est retenu, l'autre entraîné (m/s²) ; devant de tant, il est passé
  cede: 2.3, coeur: 0.34, derive: 2.4, // ce que perd par seconde le moins fort ; la part du hasard ; la course qui dévie (m/s²)
  seuil: 0.52, dure: 1.1, repos: 1.4, // il cède à tant ; au bout de tant, personne n'a gagné ; et ils se laissent tranquilles
  pousse: [1.5, 2.3], freine: 0.2, heurt: 0.3, // le bousculé : écarté (m/s), ralenti (part de sa course), ses jambes prises (s)
};

const debout = (j) => !j.absent && !j.gardien && j.mode === 'loco' && !(j.crochetT > 0) && !(j.plante > 0);
/** Ce qu'il veut de ce duel. */
function veut(m, j, o) {
  const it = j.int, q = m.balle.possesseur;
  if (it?.charge) return 1;
  if (q === j.i) return it?.protege ? 0.8 : 0.5;
  return it?.vaBalle && (q == null || q === o.i) ? 0.6 : 0.15;
}
/** Ce qu'il pèse : son corps, sa charge, son avance (av : m devant l'autre), son équilibre. */
function pese(m, j, av) {
  const it = j.int, aLui = m.balle.possesseur === j.i;
  return (j.m / 75) * (2 - j.k.appui) * (it?.charge ? 1.35 : 1) * (aLui ? (it?.protege ? 1.25 : 0.95) : 1) * (1 + 0.5 * clamp(av / 0.35, -1, 1)) * (1 - 0.4 * Math.min(1, j.d)) * (j.percee > 0 ? 2 : 1);
}
/** Ce qu'il met à rester contre l'autre, qui est vers (lx, lz) : rien quand son intention l'en éloigne franchement. */
const reste = (j, lx, lz) => { const it = j.int; return it && it.allure > 0.2 ? 1 - clamp((-(it.dx * lx + it.dz * lz) - 0.25) * 2.5, 0, 1) : 1; };

function voir(j, o, D, q, av, lx, lz) {
  const E = (j._ep ??= { o: 0, c: 1, q: 0, av: 0, t: 0 });
  E.o = o.i; E.c = lx * cos(j.cap) - lz * sin(j.cap) > 0 ? 1 : -1; E.q = q; E.av = av; E.t = D.t; j.ep = E;
}

/** L a cédé devant W : bousculé vers (x, z) ; u : leur course ; derriere : W est passé devant, L bute contre lui, sans être écarté. */
function ceder(m, W, L, x, z, ux, uz, derriere = false) {
  const K = EPAULE, b = m.balle, s = hypot(L.v.x, L.v.z), f = derriere ? 0.3 : clamp(0.45 + 0.8 * (pese(m, W, 0) / pese(m, L, 0) - 0.7), 0.35, 1), dv = derriere ? 0.5 : K.pousse[0] + (K.pousse[1] - K.pousse[0]) * f;
  const vl = L.v.x * x + L.v.z * z, main = m.humains[L.e] && m.controle[L.e] === L.i ? 0.55 : 1;
  L.v.x += x * Math.max(0, dv - vl) - ux * s * K.freine; L.v.z += z * Math.max(0, dv - vl) - uz * s * K.freine;
  L.heurt = Math.max(L.heurt ?? 0, K.heurt * main); L.d = Math.max(L.d, Math.min(0.5, L.d + 0.2)); L.recup = Math.max(L.recup, 0.4 * main);
  const B = (L._bousc ??= { t: 0, x: 0, z: 0, f: 0 }); B.t = m.t; B.x = x; B.z = z; B.f = f; L.bousc = B;
  const avait = b.possesseur === L.i && b.garde == null;
  if (avait) {
    // la balle roule devant celui qui a gagné
    b.possesseur = null; b.recepteur = null;
    const v = clamp(ux * b.v.x + uz * b.v.z, 1.5, 4.5); b.v.x = ux * v - x * 0.9; b.v.z = uz * v - z * 0.9;
  }
  m.stats.epaules++;
  m.ev('epaule', { a: W.i, b: L.i, gagnant: W.i, perdant: L.i, balle: avait });
}

/** Un duel, un pas de plus ; faux quand il est fini. */
function tenirDuel(m, D, dt) {
  const K = EPAULE, A = m.joueurs[D.a], B = m.joueurs[D.b];
  D.t += dt;
  if (!debout(A) || !debout(B) || D.t > K.dure) return false;
  const sa = hypot(A.v.x, A.v.z), sb = hypot(B.v.x, B.v.z);
  if (sa < 1.8 || sb < 1.8 || A.v.x * B.v.x + A.v.z * B.v.z < 0.6 * sa * sb) return false;
  let ux = A.v.x + B.v.x, uz = A.v.z + B.v.z; const ul = hypot(ux, uz) || 1; ux /= ul; uz /= ul;
  const dx = B.p.x - A.p.x, dz = B.p.z - A.p.z, f = dx * ux + dz * uz;
  let lx = dx - f * ux, lz = dz - f * uz; const l = hypot(lx, lz);
  if (l < 0.3 || l > K.lache || Math.abs(f) > 0.95) return false;
  lx /= l; lz /= l;
  if (Math.abs(f) > K.passe) { if (f > 0) ceder(m, B, A, -lx, -lz, ux, uz, true); else ceder(m, A, B, lx, lz, ux, uz, true); return false; }
  const ra = reste(A, lx, lz), rb = reste(B, -lx, -lz);
  if (Math.min(ra, rb) < 0.05) return false; // (l'un des deux s'en va)
  // la distance : trop loin, chacun revient de ce qu'il y met ; trop près, chacun repousse l'autre
  const vl = (B.v.x - A.v.x) * lx + (B.v.z - A.v.z) * lz, dv = clamp(clamp((K.ecart - l) * 9, -K.va, K.va) - vl, -2 * K.serre * dt, 2 * K.serre * dt);
  const pa = dv < 0 ? 0.5 * ra : 0.5, pb = dv < 0 ? 0.5 * rb : 0.5;
  // qui plie, une fois épaule contre épaule
  const au = clamp((K.ecart + K.touche - l) / 0.06, 0, 1), wa = pese(m, A, -f), wb = pese(m, B, f);
  D.q = clamp(D.q + ((wa - wb) / (wa + wb) + D.h) * K.cede * au * dt, -1, 1); if (au > 0.5) { if (D.au === 0) m.ev('epauleTouche', { a: A.i, b: B.i }); D.au += dt; }
  const der = D.q * K.derive * dt;
  // (leurs courses se retiennent)
  const vf = (B.v.x - A.v.x) * ux + (B.v.z - A.v.z) * uz, fr = clamp(vf * 0.5, -K.frotte * dt, K.frotte * dt);
  A.v.x += ux * fr; A.v.z += uz * fr; B.v.x -= ux * fr; B.v.z -= uz * fr;
  A.v.x += lx * (der - dv * pa); A.v.z += lz * (der - dv * pa);
  B.v.x += lx * (der + dv * pb); B.v.z += lz * (der + dv * pb);
  voir(A, B, D, D.q / K.seuil, -f, lx, lz); voir(B, A, D, -D.q / K.seuil, f, -lx, -lz);
  if (Math.abs(D.q) < K.seuil) return true;
  if (D.q > 0) ceder(m, A, B, lx, lz, ux, uz); else ceder(m, B, A, -lx, -lz, ux, uz);
  return false;
}

/** Deux adversaires se prennent-ils à l'épaule ? */
function commence(m, A, B) {
  const K = EPAULE, dx = B.p.x - A.p.x, dz = B.p.z - A.p.z, b = m.balle;
  if (Math.abs(dx) > K.entre || Math.abs(dz) > K.entre || b.garde != null) return false;
  if (!debout(A) || !debout(B) || A.int?.contenir || B.int?.contenir || m.t < (A.epRepos ?? -9) || m.t < (B.epRepos ?? -9)) return false;
  const sa = hypot(A.v.x, A.v.z), sb = hypot(B.v.x, B.v.z);
  if (sa < K.vite || sb < K.vite || Math.abs(sa - sb) > K.allure || A.v.x * B.v.x + A.v.z * B.v.z < K.meme * sa * sb) return false;
  let ux = A.v.x + B.v.x, uz = A.v.z + B.v.z; const ul = hypot(ux, uz) || 1; ux /= ul; uz /= ul;
  const f = dx * ux + dz * uz, lx = dx - f * ux, lz = dz - f * uz, l = hypot(lx, lz);
  if (Math.abs(f) > K.cote || l > K.entre || l < 0.35 || b.p.y > 1.2) return false;
  if (veut(m, A, B) + veut(m, B, A) < K.engage || hypot(b.p.x - A.p.x - dx / 2, b.p.z - A.p.z - dz / 2) > K.balle) return false;
  return Math.min(reste(A, lx / l, lz / l), reste(B, -lx / l, -lz / l)) > 0.4;
}

/** Tous les duels à l'épaule, un pas de plus. */
export function pasEpaules(m, dt) {
  const L = (m.epaules ??= []), J = m.joueurs;
  for (const j of J) j.ep = null;
  for (let i = L.length - 1; i >= 0; i--) if (!tenirDuel(m, L[i], dt)) {
    J[L[i].a].epRepos = J[L[i].b].epRepos = m.t + EPAULE.repos; J[L[i].a].ep = J[L[i].b].ep = null;
    L.splice(i, 1);
  }
  for (let a = 0; a < J.length; a++) for (let c = a + 1; c < J.length; c++) {
    if (J[a].e === J[c].e || J[a].ep || J[c].ep || J[a].gardien || J[c].gardien || !commence(m, J[a], J[c])) continue;
    const D = { a, b: c, t: 0, au: 0, q: 0, h: (m.rng.contacts.u() - 0.5) * 2 * EPAULE.coeur };
    if (tenirDuel(m, D, dt)) L.push(D);
  }
}
