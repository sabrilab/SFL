// Le petit pont (22/12, Sabri : « une vraie passe sur les gestes techniques » ; Bola : « t'inspirer vraiment de FIFA Volta »). Avant,
// la balle passait entre les jambes d'un défenseur planté à tous les coups, puis filait : perdue derrière lui quatre fois sur cinq.
//
//   · ses jambes (jambesOuvertes) : en garde, de profil, un pied devant l'autre, il ferme l'angle. Elles s'ouvrent quand il glisse de
//     côté et que son pied vient de s'écarter, quand il tend le pied vers la balle, quand une feinte l'a planté ; et s'il court,
//     entre deux appuis. Il faut donc le faire bouger ;
//   · le bon moment (pasPont) : demandé, il part pour que la balle arrive entre ses pieds quand ils sont écartés ; au bout de
//     PONT.patience s, ou trop près de lui, il part quand même, et la balle bute dans ses jambes ;
//   · la balle est dosée pour être reprise derrière ; celui qui le tente passe tout seul du côté que l'autre quitte et va la chercher
//     (le stick tiré en arrière l'arrête) ;
//   · l'autre reste planté, jambes écartées, la regarde passer sous lui et se retourne (j.ponte, pour le dessin : rendu/duels.js).
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { BX, CORPS, G } from './constantes.js';
import { atan2, hypot } from './maths.js';
import { cadence, clamp, enrouler, libre } from './corps.js';
import { cadenceGarde, decalageGarde, enGarde } from './garde.js';
import { balleApres } from './ballon.js';
import { porteur, programmer, chasser, envieDuPied } from './gestes.js';
import { desequilibrer } from './contacts.js';

const frac = (x) => x - Math.floor(x);

/** Les réglages (m, s, m/s, rad). */
export const PONT = {
  loin: 1.85, vu: 2.7, pres: 0.62, axe: 0.6, // l'autre : à tant de la balle au plus (demandé de plus loin, jusqu'à tant, il s'approche) ; à moins de tant, on n'attend plus ; à tant de l'axe au plus
  patience: 0.36, approche: 0.6,    // le temps d'attendre que ses jambes s'ouvrent ; et celui d'arriver à portée
  trompe: 1,                        // pris par une feinte (dribbles.js tromper), il est ouvert encore tant
  touche: 0.075,                    // de la décision au contact du pied, d'habitude
  v: [3.6, 0.42, 4.5, 7],           // la balle : tant, plus tant de sa course, entre tant et tant
  plante: 0.6, sourd: 0.45, des: 0.16, // l'autre : planté tant, il ne touche plus la balle de tant après son passage, déséquilibré de tant
  cote: 0.86, passe: 0.12,          // il passe à tant de lui ; à tant derrière lui, il file droit sur la balle
  temps: 1.3,                       // au-delà, la course est finie
  sous: { haut: 1.5, recul: [0.3, 0.5], mini: 0.2, temps: 1.8 }, // (23/12) sous la balle qu'il a levée : quand elle redescend à tant, il est à tant derrière elle (pour la poitrine ; pour le pied, elle passe devant ses genoux) ; il s'y prend au moins tant d'avance ; au bout de tant, c'est fini
};

/** Dans t secondes, une balle passera-t-elle entre ses jambes ? */
export function jambesOuvertes(m, o, t = 0) {
  if (o.g?.type === 'tacleDebout' && !o.g.fait) return true;
  if (o.mode !== 'loco') return false;
  if (o.plante > t + 0.05 || m.t + t - (o.trompeT ?? -9) < PONT.trompe) return true;
  const s = hypot(o.v.x, o.v.z);
  if (enGarde(o, false)) {
    if (s < 0.7 || Math.abs(o.gLat) < 0.45) return false;
    const x = frac(o.phase - (o.gLat > 0 ? 0 : decalageGarde(o.gLat)) + cadenceGarde(s) * t); // (la pose du pied qui s'écarte : 0)
    return x > 0.78 || x < 0.22;
  }
  if (s < 0.6) return false;
  const u = frac((o.phase + cadence(s, false) * t) * 2);
  return u > 0.2 && u < 0.8;
}

const vitesse = (s) => clamp(PONT.v[0] + PONT.v[1] * s, PONT.v[2], PONT.v[3]);
/** Le temps que met la balle, partie à v, pour arriver entre ses pieds, à L m, lui qui vient à elle (ou recule) à vo. */
const trajet = (L, v, vo) => clamp((L - 0.05) / Math.max(1.5, v - vo), 0.04, 0.5);

/** Celui entre les jambes de qui j peut la glisser : le plus proche devant lui, debout. */
export function devantLui(m, j, loin = PONT.loin) {
  // (devant sa course, ou devant son stick : il peut encore courir de travers)
  const b = m.balle.p, s = hypot(j.v.x, j.v.z), h = s > 1.2 ? atan2(j.v.x, j.v.z) : j.cap, Vt = j.veut, k = Vt?.t === m.t && Vt.a > 0.3 ? atan2(Vt.dx, Vt.dz) : h; let best = null, d = loin;
  for (const o of m.joueurs) {
    if (o.e === j.e || o.gardien || o.absent || (o.mode !== 'loco' && o.g?.type !== 'tacleDebout')) continue;
    const rx = o.p.x - b.x, rz = o.p.z - b.z, L = hypot(rx, rz);
    const a = atan2(o.p.x - j.p.x, o.p.z - j.p.z);
    if (L < d && Math.min(Math.abs(enrouler(a - h)), Math.abs(enrouler(a - k))) < PONT.axe) { best = o; d = L; }
  }
  return best;
}
/** Vu de la balle : jusqu'à o, et quand elle y serait si le pied la touchait dans h s. */
const V = { ux: 0, uz: 1, L: 0, v: 0, t: 0 };
function vers(m, j, o, h) {
  const b = m.balle.p, rx = o.p.x - b.x, rz = o.p.z - b.z, L = hypot(rx, rz) || 1e-6;
  V.ux = rx / L; V.uz = rz / L; V.L = L; V.v = vitesse(hypot(j.v.x, j.v.z));
  V.t = h + trajet(L, V.v, o.v.x * V.ux + o.v.z * V.uz);
  return V;
}

/** Dans combien de temps s'ouvriront-elles, à la balle qui partirait alors ? Infinity : pas d'ici la fin de PONT.patience. */
export function ouvreBientot(m, j, o) {
  const t0 = vers(m, j, o, PONT.touche).t;
  for (let t = 0; t <= PONT.patience; t += 0.03) if (jambesOuvertes(m, o, t0 + t)) return t;
  return Infinity;
}

/** Il le demande (le stick, ou le bouton dribble quand c'est le moment) : faux si personne n'est devant lui. */
export function demanderPont(m, j) {
  const b = m.balle;
  if (!libre(j) || porteur(m) !== j || b.p.y > 0.4 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 1.3) return false;
  const o = devantLui(m, j, PONT.vu);
  if (!o) return false;
  j.prepa = { nom: 'pont', t0: m.t, o: o.i };
  attendre(m, j);
  return true;
}
/** Il attend que l'autre s'ouvre, en allant sur la balle. */
function attendre(m, j) {
  const Q = j.prepa, b = m.balle, o = m.joueurs[Q.o], s = hypot(j.v.x, j.v.z), d = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  if (!libre(j) || porteur(m) !== j || j.demande || b.p.y > 0.4 || (o.mode !== 'loco' && o.g?.type !== 'tacleDebout')) { j.prepa = null; return; }
  const A = vers(m, j, o, PONT.touche);
  if (A.L > PONT.loin) {
    if (m.t - Q.t0 > PONT.approche) { j.prepa = null; return; }
    Q.t1 = m.t;
  } else if (jambesOuvertes(m, o, A.t) || A.L < PONT.pres || m.t - (Q.t1 ?? Q.t0) > PONT.patience) {
    j.prepa = null;
    programmer(m, j, 'petitPont', A.ux, A.uz, { o: o.i }, { max: 0.12 });
    return;
  }
  if (d > 0.5) chasser(m, j, A.ux, A.uz, s, d, false); else j.conduit = 1;
}

/** De quel côté passer (1 : à gauche de la balle) : celui que l'autre quitte, celui du stick, là où il y a de la place. */
function quelCote(m, j, o, ux, uz) {
  const lx = uz, lz = -ux, Vt = j.veut; // sa gauche
  let n = -0.5 * (o.v.x * lx + o.v.z * lz) + 0.35 * ((j.v.x - ux * (j.v.x * ux + j.v.z * uz)) * lx + (j.v.z - uz * (j.v.x * ux + j.v.z * uz)) * lz) + 0.8 * ((j.p.x - o.p.x) * lx + (j.p.z - o.p.z) * lz);
  if (Vt?.t === m.t && Vt.a > 0.3) n += 0.9 * (Vt.dx * lx + Vt.dz * lz);
  for (const c of [1, -1]) {
    const x = o.p.x + c * lx * PONT.cote + ux * 0.6, z = o.p.z + c * lz * PONT.cote + uz * 0.6;
    if (Math.abs(x) > BX - 0.6) n -= c * 3;
    for (const q of m.joueurs) if (q !== j && q !== o && !q.absent) n -= c * 1.2 * Math.max(0, 1 - hypot(q.p.x - x, q.p.z - z) / 1.4);
  }
  return n >= 0 ? 1 : -1;
}

/** Le pied est à la balle : elle part entre ses pieds (croit : à quel point il se fait prendre, dribbles.js credule). */
export function jouerPont(m, j, a, croit) {
  const b = m.balle, o = m.joueurs[a.o], A = vers(m, j, o, 0), vo = o.plante > 0 ? 0 : A.t;
  // (là où il sera quand elle arrive)
  const rx = o.p.x + o.v.x * vo - b.p.x, rz = o.p.z + o.v.z * vo - b.p.z, L = hypot(rx, rz) || 1e-6, ux = rx / L, uz = rz / L;
  const passe = jambesOuvertes(m, o, A.t);
  b.v.x = ux * A.v; b.v.z = uz * A.v; b.v.y = 0;
  b.possesseur = null; b.recepteur = passe ? j.i : null;
  j.horsAimant = m.t + 0.2;
  if (passe) {
    o.ouvertT = m.t + A.t + 0.25; o.recup = Math.max(o.recup, A.t + PONT.sourd);
    o.plante = Math.max(o.plante, PONT.plante * croit); desequilibrer(m, o, PONT.des * croit);
    const c = quelCote(m, j, o, ux, uz);
    o.ponte = { t: m.t, passe: m.t + A.t, ux, uz, c };
    j.pont = { o: o.i, c, ux, uz, t: m.t, non: 0 };
  }
  (j.derniers ??= []).unshift('pont'); j.derniers.length = Math.min(3, j.derniers.length);
  m.ev('petitPont', { j: j.i, o: o.i, passe });
}

/** À chaque pas : il attend l'ouverture ; puis il contourne l'autre et va chercher sa balle derrière lui. */
export function pasPont(m, j) {
  if (j.prepa?.nom === 'pont') { attendre(m, j); return; }
  const P = j.pont; if (!P) return;
  if (P.leve) { sousElle(m, j, P); return; }
  const b = m.balle, o = m.joueurs[P.o], it = j.int, Vt = j.veut;
  if (b.possesseur != null || b.garde != null || b.dernier !== j.i || j.mode !== 'loco' || it.action || j.demande || m.t - P.t > PONT.temps) { j.pont = null; return; }
  const a = (j.p.x - o.p.x) * P.ux + (j.p.z - o.p.z) * P.uz; // (négatif : pas encore à sa hauteur)
  const x = a < PONT.passe ? o.p.x + P.c * P.uz * PONT.cote + P.ux * 0.3 : b.p.x + b.v.x * 0.22, z = a < PONT.passe ? o.p.z - P.c * P.ux * PONT.cote + P.uz * 0.3 : b.p.z + b.v.z * 0.22;
  const dx = x - j.p.x, dz = z - j.p.z, L = hypot(dx, dz) || 1e-6;
  if (Vt?.t === m.t && Vt.a > 0.4 && (Vt.dx * dx + Vt.dz * dz) / L < -0.35) { P.non++; if (P.non > 14) { j.pont = null; return; } } else P.non = 0;
  it.dx = dx / L; it.dz = dz / L; it.allure = 1; it.sprint = 1; it.vaBalle = true; it.contenir = false; it.protege = false; it.charge = false;
}

const eS = { x: 0, z: 0 };
/**
 * (23/12) Sous la balle qu'il vient de lever par-dessus l'autre, ou par-dessus lui (sombrero, arc-en-ciel : dribbles.js, lever). Il court
 * à l'allure qui l'amène juste derrière elle quand elle redescend à hauteur d'épaule, et il garde la sienne ensuite : elle retombe
 * devant lui, dans sa course. (Il partait à fond, la dépassait, puis l'attendait arrêté, et elle lui tombait dans le dos.) L'autre sur
 * son chemin, il passe à côté. Le stick tiré en arrière l'arrête.
 */
function sousElle(m, j, P) {
  const b = m.balle, it = j.int, Vt = j.veut, S = PONT.sous;
  if (j.mode === 'geste' && j.g?.donnees?.envol != null) return; // (il finit son geste)
  // (reprise de la poitrine ou du pied, la suite est à lui comme d'habitude)
  if (b.possesseur != null || b.garde != null || b.dernier !== j.i || b.dernierT > P.t + 0.1 || j.mode !== 'loco' || it.action || j.demande || m.t - P.t > S.temps) { j.pont = null; return; }
  const haut = b.p.y - S.haut, q = b.v.y * b.v.y + 2 * G * haut, T = Math.max(S.mini, q > 0 ? (b.v.y + Math.sqrt(q)) / G : 0);
  balleApres(b, T, eS);
  const vb = hypot(b.v.x, b.v.z), ux = vb > 0.5 ? b.v.x / vb : P.ux, uz = vb > 0.5 ? b.v.z / vb : P.uz;
  const recul = S.recul[envieDuPied(b, j) ? 1 : 0], X = eS.x - ux * recul, Z = eS.z - uz * recul; let x = X, z = Z, L = hypot(X - j.p.x, Z - j.p.z);
  const o = P.o == null ? null : m.joueurs[P.o];
  if (o && !o.absent && (j.p.x - o.p.x) * P.ux + (j.p.z - o.p.z) * P.uz < PONT.passe) {
    // (celui qu'il a lobé est encore devant : à côté de lui d'abord, s'il est sur le chemin)
    const lx = X - j.p.x, lz = Z - j.p.z, k = clamp(((o.p.x - j.p.x) * lx + (o.p.z - j.p.z) * lz) / (lx * lx + lz * lz + 1e-6), 0, 1);
    if (hypot(o.p.x - j.p.x - lx * k, o.p.z - j.p.z - lz * k) < PONT.cote - 0.06) {
      x = o.p.x + P.c * P.uz * PONT.cote + P.ux * 0.3; z = o.p.z - P.c * P.ux * PONT.cote + P.uz * 0.3;
      L = hypot(x - j.p.x, z - j.p.z) + hypot(X - x, Z - z);
    }
  }
  const dx = x - j.p.x, dz = z - j.p.z, D = hypot(dx, dz) || 1e-6, v = clamp(L / T, 0, CORPS.vSprint);
  if (Vt?.t === m.t && Vt.a > 0.4 && (Vt.dx * dx + Vt.dz * dz) / D < -0.35) { P.non++; if (P.non > 14) { j.pont = null; return; } } else P.non = 0;
  it.dx = dx / D; it.dz = dz / D; it.allure = Math.min(1, v / CORPS.vTrot); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
  it.vaBalle = true; it.contenir = false; it.protege = false; it.charge = false;
}
