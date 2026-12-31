// Le petit pont (22/12, Sabri : « une vraie passe sur les gestes techniques » ; Bola : « t'inspirer vraiment de FIFA Volta »). Avant,
// la balle passait entre les jambes d'un défenseur planté à tous les coups, puis filait : perdue derrière lui quatre fois sur cinq.
//
//   · ses jambes (jambesOuvertes) : en garde, de profil, un pied devant l'autre, il ferme l'angle. Elles s'ouvrent quand il glisse de
//     côté et que son pied vient de s'écarter, quand il tend le pied vers la balle, quand une feinte l'a planté ; et s'il court,
//     entre deux appuis. Il faut donc le faire bouger ;
//   · le bon moment (attendre) : demandé, il part pour que la balle arrive entre ses pieds quand ils sont écartés ;
//   · (24/12) l'appel : ils sont fermés, et rien ne va les ouvrir (un défenseur qui vient droit, qui recule droit, qui attend). Mesuré
//     dans de vrais matchs, c'était deux fois sur trois, et la balle butait dans ses jambes. Alors il les lui fait ouvrir, comme on
//     fait dans la rue : l'épaule part d'un côté, comme s'il y allait ; l'autre lit ce geste comme n'importe quel dribble (elimine.js : le
//     moment, la ruse, la lecture, la mémoire). Au bon moment il mord, un grand pas de ce côté, et la balle passe entre les deux
//     pieds ; trop tôt, trop tard ou déjà vu, il ne bouge pas, et elle bute dans ses jambes ;
//   · la balle est dosée pour être reprise derrière ; celui qui le tente passe tout seul du côté que l'autre quitte et va la chercher
//     (le stick tiré en arrière l'arrête) ;
//   · l'autre reste planté, jambes écartées (j.ponte, pour le dessin : rendu/duels.js) ; elle passe, ses pieds se referment trop tard, il
//     se plie pour la chercher sous lui et se retourne (23/12 : pasPonte, et la fiche « ferme » d'elimine.js) ;
//   · le grand pont (23/12, Bola : « les dribbles, tu peux en rajouter d'autres ») : lancé, il la pousse d'un côté de l'autre et passe de
//     l'autre côté, puis la reprend derrière lui, s'il y a la place (demanderGrandPont, la même course que ci-dessus : pasPont).
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { CORPS, DEDANS, G, LB } from './constantes.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { cadence, clamp, enrouler, libre } from './corps.js';
import { cadenceGarde, decalageGarde, enGarde } from './garde.js';
import { balleApres } from './ballon.js';
import { porteur, programmer, chasser, envieDuPied, vitesseTouche } from './gestes.js';
import { eliminer, entrePieds, juger, leurrer, LECTURE, lire } from './elimine.js';
import { avanceSur, forcePour, tempsCourse } from './vision.js';

const frac = (x) => x - Math.floor(x), eS = { x: 0, z: 0 }, eO = { x: 0, z: 0 };

/** Les réglages (m, s, m/s, rad). */
export const PONT = {
  loin: 1.85, vu: 2.7, pres: 0.62, axe: 0.6, // l'autre : à tant de la balle au plus (demandé de plus loin, jusqu'à tant, il s'approche) ; à moins de tant, on n'attend plus ; à tant de l'axe au plus
  patience: 0.36, approche: 0.6,    // le temps d'attendre que ses jambes s'ouvrent ; et celui d'arriver à portée
  trompe: 1,                        // pris par une feinte (dribbles.js tromper), il est ouvert encore tant
  touche: 0.075,                    // de la décision au contact du pied, d'habitude
  force: 1.12, lit: 0.09, tot: 0.2, // (24/12) l'appel : ce qu'il vaut (elimine.js ; 1 : un passement) ; l'autre y répond tant après ; et il le commence quand la balle est encore à tant de plus que le bon moment
  biais: 0.5,                       // et de combien sa course y va (part de l'avant)
  v: [3.6, 0.42, 4.5, 7],           // la balle : tant, plus tant de sa course, entre tant et tant
  plante: 0.6, sourd: 0.45, ferme: 0.02, // l'autre : planté tant, il ne touche plus la balle de tant après son passage ; ses pieds se referment tant avant elle
  cote: 0.86, passe: 0.12, file: 0.12, // il passe à tant de lui ; à tant derrière lui, il file droit sur la balle, et il ne la reprend pas avant tant après son passage (il la rattrapait sous l'autre)
  derriere: 1.8, suivant: 0.05,     // (31/12) il la reprend à tant derrière lui, s'il y est au moins tant avant un autre adversaire
  temps: 1.3,                       // au-delà, la course est finie
  sous: { haut: 1.5, recul: [0.3, 0.5], mini: 0.2, temps: 1.8 }, // (23/12) sous la balle qu'il a levée : quand elle redescend à tant, il est à tant derrière elle (pour la poitrine ; pour le pied, elle passe devant ses genoux) ; il s'y prend au moins tant d'avance ; au bout de tant, c'est fini
};

/** Le grand pont (m, s, m/s) : la balle d'un côté de lui, le joueur de l'autre. */
export const GRAND = {
  loin: 4.2, pres: 1.35, axe: 0.75,  // l'autre : à tant de la balle, à tant de l'axe
  cote: 1.06,                       // elle passe à tant de lui : sa jambe tendue n'y arrive pas
  derriere: [2, 2.6, 3.3],          // et se reprend à tant derrière lui
  v: 7, a: 6.5, tourne: 0.12,       // sa course jusque-là : tant au plus, il gagne tant par seconde ; le temps d'un virage
  force: 1.15, plus: 0.1, kv: 0.45,  // ce que vaut la feinte, et son bon moment (elimine.js, leurrer) : la balle part tout de suite, leur vitesse compte moins
  large: 0.9,                       // il passe à tant de lui, et file vers la balle dès qu'il est à tant de sa hauteur
  tot: -0.35,
  prix: 2.4, trop: 3.6,             // au-dessus : pas la place ; et quand c'est lui qui le demande
  approche: 0.8, court: 4.2, marge: 0.42, // (31/12) demandé de plus loin : il va sur lui tant au plus, à tant ; et le tente à tant au-delà du bon moment
  vers: 0.45, ecart: 1.05,          // sa course y va, écartée de tant au plus de son stick ; au-delà de tant, l'autre n'est plus devant lui
  presse: 0.2, autres: 2.2,         // un autre adversaire qui y serait moins de tant après lui, ou qui coupe la balle : pas la place
};

/**
 * (31/12) La touche longue devant lui (m, s, m/s, rad) : jusqu'où la pousser pour la reprendre le premier. Avant, elle partait à sa vitesse plus 3,2 m/s,
 * droit devant, sans regarder personne : sur 143 demandées dans de vrais matchs, 41 allaient à un adversaire.
 */
export const POUSSEE = {
  loin: [1.8, 2.4, 3.1, 3.9, 4.8],  // il la reprend à tant de là où elle part
  angle: [0, 0.2, -0.2, 0.42, -0.42, 0.66, -0.66], droit: [0, 0.2, -0.2], // écartée de tant de ce que montre le stick ; celle que la manette demande tout droit
  jambe: 0.3, part: 0.04, plus: 0.8, max: 9.5, // sa jambe ; le temps de la quitter ; elle va au moins à tant de plus que lui, et à tant au plus
  avance: 0.14,                     // ce qu'il lui faut d'avance sur le premier adversaire
  bord: 0.35, fond: 1, reprend: 0.3, // loin des lignes ; et il ne la reprend pas avant tant
  note: [2.4, 0.5, 1.1, 0.14],      // son avance (jusqu'à tant), l'écart, la distance
};

/** Debout devant lui, ou en train de se jeter, ou de se reprendre : on peut encore la lui glisser entre les jambes. */
const passable = (o) => o.mode === 'loco' || o.g?.type === 'tacleDebout' || o.g?.type === 'elimine';
/** Dans t secondes, une balle passera-t-elle entre ses jambes ? */
export function jambesOuvertes(m, o, t = 0) {
  if (o.g?.type === 'tacleDebout' && !o.g.fait) return true;
  // (23/12 : pris par un dribble, un pied planté loin de l'autre ; elimine.js ; 24/12 : un faux pas devant un vrai dribble, il ne se referme pas tout de
  // suite non plus : entre la fin du faux pas et sa garde retrouvée, la balle butait dans ses jambes)
  if (o.g?.type === 'elimine') return !/ferme/.test(o.g.nom) && (o.g.t + t < o.g.donnees.F.revient || (o.g.nom === 'hesite' && m.t + t - o.prisT < PONT.trompe));
  if (o.mode !== 'loco') return false;
  if (o.plante > t + 0.05 || m.t + t - o.prisT < PONT.trompe) return true;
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

/** (24/12) … et y passera-t-elle encore un peu plus tôt ou un peu plus tard ? (le pied ne la touche jamais tout à fait à l'instant prévu) */
const grandOuvertes = (m, o, t) => jambesOuvertes(m, o, t) && (o.g?.type === 'elimine' || (jambesOuvertes(m, o, t - 0.04) && jambesOuvertes(m, o, t + 0.05)));

const vitesse = (s) => clamp(PONT.v[0] + PONT.v[1] * s, PONT.v[2], PONT.v[3]);
/** (24/12) Où sera le milieu de ses pieds dans t secondes : pris, sa fiche le dit ; planté, il s'arrête ; sinon il continue. */
function ouSera(o, t, out) {
  if (o.g?.type === 'elimine') return entrePieds(o, t, out);
  const s = hypot(o.v.x, o.v.z), t1 = o.plante > 0 ? Math.min(t, Math.max(0, s - 0.6) / CORPS.frein) : t, k = o.plante > 0 && s > 0.6 ? (s * t1 - (CORPS.frein * t1 * t1) / 2 + 0.6 * (t - t1)) / s : t;
  out.x = o.p.x + o.v.x * k; out.z = o.p.z + o.v.z * k;
  return out;
}

/** Celui entre les jambes de qui j peut la glisser : le plus proche devant lui, debout. */
export function devantLui(m, j, loin = PONT.loin, axe = PONT.axe) {
  // (devant sa course, ou devant son stick : il peut encore courir de travers)
  const b = m.balle.p, s = hypot(j.v.x, j.v.z), h = s > 1.2 ? atan2(j.v.x, j.v.z) : j.cap, Vt = j.veut, k = Vt?.t === m.t && Vt.a > 0.3 ? atan2(Vt.dx, Vt.dz) : h; let best = null, d = loin;
  for (const o of m.joueurs) {
    if (o.e === j.e || o.gardien || o.absent || !passable(o)) continue;
    const rx = o.p.x - b.x, rz = o.p.z - b.z, L = hypot(rx, rz);
    const a = atan2(o.p.x - j.p.x, o.p.z - j.p.z);
    if (L < d && Math.min(Math.abs(enrouler(a - h)), Math.abs(enrouler(a - k))) < axe) { best = o; d = L; }
  }
  return best;
}
/** Vu de la balle : jusqu'à o (L : maintenant), vers où et à quelle vitesse la pousser si le pied la touche dans h s, et quand elle serait entre ses pieds. */
const V = { ux: 0, uz: 1, L: 0, v: 0, t: 0 };
function vers(m, j, o, h) {
  const b = m.balle, bx = b.p.x + b.v.x * h, bz = b.p.z + b.v.z * h; let t = 0.3;
  V.v = vitesse(hypot(j.v.x, j.v.z)); V.L = hypot(o.p.x - b.p.x, o.p.z - b.p.z);
  for (let i = 0; i < 3; i++) {
    ouSera(o, h + t, eO);
    const rx = eO.x - bx, rz = eO.z - bz, L = hypot(rx, rz) || 1e-6;
    V.ux = rx / L; V.uz = rz / L; t = clamp(L / Math.max(1.5, V.v - 0.6 * t), 0.04, 0.7);
  }
  V.t = h + t;
  return V;
}

/** Dans combien de temps s'ouvriront-elles, à la balle qui partirait alors ? Infinity : pas d'ici la fin de PONT.patience. */
export function ouvreBientot(m, j, o) {
  const t0 = vers(m, j, o, PONT.touche).t;
  for (let t = 0; t <= PONT.patience; t += 0.03) if (grandOuvertes(m, o, t0 + t)) return t;
  return Infinity;
}

/** (31/12) Un autre la prendrait derrière lui, ou elle sortirait : ce n'est pas là qu'il faut la lui glisser. */
function couvert(m, j, o) {
  const b = m.balle, A = vers(m, j, o, PONT.touche), R = A.L + PONT.derriere, x = b.p.x + A.ux * R, z = b.p.z + A.uz * R;
  return Math.abs(x) > DEDANS || Math.abs(z) > LB - 0.6 || avanceSur(m, j.e, b.p.x, b.p.z, x, z, A.v, 1, o) < PONT.suivant;
}

/** Il le demande (le stick, ou le bouton dribble quand c'est le moment) : faux si personne n'est devant lui. */
export function demanderPont(m, j) {
  const b = m.balle;
  if (!libre(j) || porteur(m) !== j || b.p.y > 0.4 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 1.3) return false;
  const o = devantLui(m, j, PONT.vu);
  if (!o || couvert(m, j, o)) return false;
  j.prepa = { nom: 'pont', t0: m.t, o: o.i, t1: null, app: null, c: 0, lu: false };
  return !attendre(m, j);
}
/** Il va sur l'autre ; ses jambes s'ouvrent, il la glisse ; sinon, au bon moment, il lui fait croire qu'il part d'un côté. */
function attendre(m, j) {
  const Q = j.prepa, b = m.balle, o = m.joueurs[Q.o], s = hypot(j.v.x, j.v.z), d = hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  if (!libre(j) || porteur(m) !== j || j.demande || b.p.y > 0.4 || !passable(o)) { j.prepa = null; return false; }
  if (Q.app != null && !Q.lu && m.t - Q.app >= PONT.lit - 1e-9) { Q.lu = true; mordre(m, j, o, Q.c); }
  const A = vers(m, j, o, PONT.touche), pret = A.L < PONT.loin || Q.lu;
  if (pret) Q.t1 ??= m.t;
  Q.mene = !pret && Q.app == null; // (31/12 : trop loin encore, il conduit sa balle vers lui ; elle roulait toute seule, jusqu'à la ligne quelquefois)
  if ((pret && grandOuvertes(m, o, A.t)) || A.L < PONT.pres || (Q.lu && ouvreBientot(m, j, o) > 0.14)) {
    j.prepa = null;
    programmer(m, j, 'petitPont', A.ux, A.uz, { o: o.i, c: Q.app == null ? 0 : -Q.c }, { max: 0.12 });
    return false;
  }
  if (Q.app == null) {
    // (à quelle vitesse la balle et lui se rapprochent : le bon moment, elimine.js ; trop loin encore, il s'approche ; l'autre recule aussi vite : à côté)
    const vc = clamp((j.v.x - o.v.x) * A.ux + (j.v.z - o.v.z) * A.uz, 0, 7), bon = LECTURE.loin[0] + LECTURE.loin[1] * vc;
    if (A.L < bon + PONT.tot + PONT.lit * vc) {
      if (!pret || ouvreBientot(m, j, o) > 0.1 || m.t - Q.t1 > PONT.patience) { Q.app = m.t; Q.c = -quelCote(m, j, o, A.ux, A.uz); j.epauleFeinte = { t: m.t, c: Q.c }; }
    } else if (m.t - Q.t0 > PONT.approche) { j.prepa = null; return !demanderGrandPont(m, j, false, Q.t0); }
  }
  if (Q.app != null) { // (sa course y va aussi, le temps d'un pas)
    const it = j.int, dx = A.ux + PONT.biais * Q.c * A.uz, dz = A.uz - PONT.biais * Q.c * A.ux, l = hypot(dx, dz);
    it.dx = dx / l; it.dz = dz / l; it.allure = Math.max(it.allure ?? 0, 0.8);
  }
  if (Q.mene) return false;
  if (d > 0.5) chasser(m, j, A.ux, A.uz, s, d, false); else j.conduit = 1;
  return false;
}
/** (24/12) L'épaule est partie du côté c (1 : à la gauche de j) : o y croit, ou non. */
function mordre(m, j, o, c) {
  if (o.mode !== 'loco') return; // (il se jette déjà, ou un autre geste l'a pris : ses jambes sont ce qu'elles sont)
  const b = m.balle, rx = o.p.x - j.p.x, rz = o.p.z - j.p.z, L = hypot(rx, rz) || 1, ux = rx / L, uz = rz / L, wx = c * uz, wz = -c * ux;
  const va = -(o.v.x * ux + o.v.z * uz), q = lire(m, j, o, 'petitPont', PONT.force, hypot(b.p.x - o.p.x, b.p.z - o.p.z), va + j.v.x * ux + j.v.z * uz, va, o.v.x * wx + o.v.z * wz), R = juger(q);
  if (q > 0) { o.trompeNom = 'petitPont'; o.trompeT = m.t; }
  if (R) { o.prisT = R === 'elimine' ? m.t : o.prisT; eliminer(m, j, o, 'petitPont', wx, wz, R === 'elimine' ? 'mord' : 'hesite'); } else { o.lit = m.t + 0.6; o.essai = 0; }
}

/** De quel côté passer (1 : à gauche de la balle) : celui que l'autre quitte, celui du stick, là où il y a de la place. */
function quelCote(m, j, o, ux, uz) {
  const lx = uz, lz = -ux, Vt = j.veut; // sa gauche
  let n = -0.5 * (o.v.x * lx + o.v.z * lz) + 0.35 * ((j.v.x - ux * (j.v.x * ux + j.v.z * uz)) * lx + (j.v.z - uz * (j.v.x * ux + j.v.z * uz)) * lz) + 0.8 * ((j.p.x - o.p.x) * lx + (j.p.z - o.p.z) * lz);
  if (Vt?.t === m.t && Vt.a > 0.3) n += 0.9 * (Vt.dx * lx + Vt.dz * lz);
  for (const c of [1, -1]) {
    const x = o.p.x + c * lx * PONT.cote + ux * 0.6, z = o.p.z + c * lz * PONT.cote + uz * 0.6;
    if (Math.abs(x) > DEDANS) n -= c * 3;
    for (const q of m.joueurs) if (q !== j && q !== o && !q.absent) n -= c * 1.2 * Math.max(0, 1 - hypot(q.p.x - x, q.p.z - z) / 1.4);
  }
  return n >= 0 ? 1 : -1;
}

/** Le pied est à la balle : elle part entre ses pieds (croit : à quel point il se fait prendre, dribbles.js credule). */
export function jouerPont(m, j, a, croit) {
  const b = m.balle, o = m.joueurs[a.o], A = vers(m, j, o, 0), ux = A.ux, uz = A.uz; // (là où seront ses pieds quand elle arrive)
  const passe = jambesOuvertes(m, o, A.t);
  b.v.x = ux * A.v; b.v.z = uz * A.v; b.v.y = 0;
  b.possesseur = null; b.recepteur = passe ? j.i : null;
  j.horsAimant = m.t + 0.2;
  j.recup = Math.max(j.recup, A.t + PONT.file); // (24/12 : elle bute dans ses jambes ; il ne la reprend pas avant, il la rattrapait aussitôt et rien ne se voyait)
  if (passe) {
    o.ouvertT = m.t + A.t + 0.25; o.recup = Math.max(o.recup, A.t + PONT.sourd);
    o.plante = Math.max(o.plante, PONT.plante * croit);
    const c = a.c || quelCote(m, j, o, ux, uz);
    o.ponte = { t: m.t, passe: m.t + A.t, ux, uz, c, de: j.i, ferme: false };
    j.pont = { o: o.i, c, ux, uz, t: m.t, non: 0 };
  }
  j.partiT = m.t; (j.derniers ??= []).unshift('pont'); j.derniers.length = Math.min(3, j.derniers.length);
  m.ev('petitPont', { j: j.i, o: o.i, passe });
}

const gR = { c: 1, x: 0, z: 0, t: 0, v: 0, prix: 9 };
const gP = { h: 0, v: 0, t: 0, avance: -9, note: -Infinity };
/** Combien de temps pour courir d m, parti à s m/s. */
function course(d, s) {
  const { v, a } = GRAND, t1 = Math.max(0, (v - s) / a), d1 = s * t1 + (a * t1 * t1) / 2;
  return GRAND.tourne + (d < d1 ? (Math.sqrt(s * s + 2 * a * d) - s) / a : t1 + (d - d1) / v);
}
/** Le grand pont qui passe le mieux devant o : de quel côté il court (c, 1 : à gauche), où et quand il la reprend, à quelle vitesse la pousser. */
function grand(m, j, o, h) {
  const b = m.balle, s = hypot(j.v.x, j.v.z), Vt = j.veut, stick = Vt?.t === m.t && Vt.a > 0.3;
  const bx = b.p.x + b.v.x * h, bz = b.p.z + b.v.z * h, ox = o.p.x + 0.25 * o.v.x, oz = o.p.z + 0.25 * o.v.z, L = hypot(ox - bx, oz - bz) || 1e-6;
  const ux = (ox - bx) / L, uz = (oz - bz) / L, lx = uz, lz = -ux, jx = j.p.x + j.v.x * h, jz = j.p.z + j.v.z * h;
  gR.prix = 9;
  if (L < GRAND.pres) return gR;
  for (const c of [1, -1]) for (const R of GRAND.derriere) {
    const e = (GRAND.cote * (L + R)) / L, x = ox + ux * R - c * lx * e, z = oz + uz * R - c * lz * e, qx = ox + c * lx * GRAND.large, qz = oz + c * lz * GRAND.large;
    const t = course(hypot(qx - jx, qz - jz) + hypot(x - qx, z - qz), s), v = vitesseTouche(hypot(x - bx, z - bz), t, 1);
    // (la balle dans le terrain, lui aussi ; personne d'autre pour l'intercepter ; plutôt le côté du stick, et celui que l'autre quitte)
    let p = 1.6 * t + 3 * (Math.max(0, Math.abs(x) - DEDANS + 0.1) + Math.max(0, Math.abs(z) - LB + 1.2) + Math.max(0, Math.abs(qx) - DEDANS - 0.1)) + 1.2 * Math.max(0, v - 8.5) + 0.35 * c * (o.v.x * lx + o.v.z * lz);
    if (stick) p -= 0.9 * c * (Vt.dx * lx + Vt.dz * lz);
    for (const q of m.joueurs) {
      if (q === j || q === o || q.absent || q.mode === 'sol') continue;
      const d = hypot(q.p.x + 0.4 * q.v.x - x, q.p.z + 0.4 * q.v.z - z);
      if (q.e === j.e) p += 0.5 * Math.max(0, 1 - d);
    }
    // (31/12 : l'heure où les autres y sont, et ceux qui la coupent en route ; la distance seule laissait croire à de la place)
    p += GRAND.autres * 4 * Math.max(0, GRAND.presse - avanceSur(m, j.e, bx, bz, x, z, v, 1, o));
    if (p < gR.prix) { gR.prix = p; gR.c = c; gR.x = x; gR.z = z; gR.t = t; gR.v = v; }
  }
  return gR;
}
/** Devant qui le tenter, et s'il y a la place : le défenseur, ou null. */
export function grandPontPossible(m, j) {
  const o = devantLui(m, j, GRAND.loin, GRAND.axe);
  return o && grand(m, j, o, PONT.touche).prix < GRAND.prix ? o : null;
}
/** Vers où il veut aller : son stick, sinon sa course, sinon devant lui. */
const veut = (m, j) => (j.veut?.t === m.t && j.veut.a > 0.3 ? atan2(j.veut.dx, j.veut.dz) : hypot(j.v.x, j.v.z) > 0.8 ? atan2(j.v.x, j.v.z) : j.cap);
/**
 * (23/12) Il le demande : la balle part au contact du pied. (31/12) Pas de n'importe où : elle partait tout de suite, même à quatre mètres de lui, il
 * n'était pas dupe et la prenait en passant (46 fois sur 56, dans de vrais matchs). Il va sur lui, balle au pied, et la joue au bon moment (approcher).
 * Personne devant lui : il la pousse là où il la reprendra. Faux : ni l'un ni l'autre, un autre geste (dribbles.js). pont : un petit pont demandé, il le
 * fait dès que l'autre est à portée ; t0 : depuis quand il le veut.
 */
export function demanderGrandPont(m, j, pont = false, t0 = m.t) {
  const b = m.balle;
  if (!libre(j) || porteur(m) !== j || b.p.y > 0.4 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 1.3) return false;
  const o = devantLui(m, j, GRAND.loin, GRAND.axe);
  if (o) { j.prepa = { nom: 'grandPont', t0, o: o.i, pont, mene: true }; return !approcher(m, j); }
  return longue(m, j);
}
/** (31/12) Il la pousse là où il la reprendra le premier ; faux : pas la place. */
function longue(m, j) {
  const h = veut(m, j), P = poussee(m, j, h, PONT.touche);
  if (P.avance < POUSSEE.avance) return false;
  programmer(m, j, 'pousser', sin(P.h), cos(P.h), { h, large: true }, { max: 0.16 });
  return true;
}
/** (31/12) Il va sur l'autre jusqu'au bon moment (elimine.js) ; vrai : ça ne se fera pas, un autre geste. */
function approcher(m, j) {
  const Q = j.prepa, b = m.balle, o = m.joueurs[Q.o], s = hypot(j.v.x, j.v.z);
  if (!libre(j) || porteur(m) !== j || j.demande || b.p.y > 0.4) { j.prepa = null; return false; }
  const L = hypot(o.p.x - b.p.x, o.p.z - b.p.z) || 1e-6, ux = (o.p.x - b.p.x) / L, uz = (o.p.z - b.p.z) / L, h = veut(m, j), e = enrouler(atan2(ux, uz) - h);
  const vc = clamp((j.v.x - o.v.x) * ux + (j.v.z - o.v.z) * uz, 0, 7);
  if (Q.pont && L < PONT.vu && passable(o)) { j.prepa = null; if (demanderPont(m, j)) return false; j.prepa = Q; Q.pont = false; }
  const reste = L - vc * PONT.touche - (LECTURE.loin[0] + GRAND.plus + LECTURE.loin[1] * GRAND.kv * vc + GRAND.marge);
  // (il n'y sera pas à temps, l'autre recule : tout de suite autre chose, plutôt que d'attendre pour rien. Une touche longue à côté de lui, s'il y a la place)
  const T = Math.max(0, reste) / Math.max(vc, clamp(GRAND.court - (o.v.x * ux + o.v.z * uz), 0.5, 7));
  if (!passable(o) || Math.abs(e) > GRAND.ecart || L > GRAND.loin + 0.6 || m.t - Q.t0 + T > GRAND.approche) { j.prepa = null; return !longue(m, j); }
  if (reste < 0) {
    j.prepa = null;
    const A = grand(m, j, o, PONT.touche); if (A.prix > GRAND.trop) return true;
    const dx = A.x - b.p.x, dz = A.z - b.p.z, l = hypot(dx, dz) || 1;
    programmer(m, j, 'grandPont', dx / l, dz / l, { o: o.i, c: A.c, dx, dz, v: A.v, t: A.t }, { max: 0.16 });
    return false;
  }
  const it = j.int, H = h + clamp(e, -GRAND.vers, GRAND.vers);
  // (sa balle avec lui, par touches, comme dans sa course : mene ; monde.js)
  if ((j.veut?.t === m.t && j.veut.a > 0.3) || s > 0.8) { it.dx = sin(H); it.dz = cos(H); it.allure = Math.max(it.allure ?? 0, 0.8); }
  return false;
}
/** (31/12) Où et à quelle force pousser la balle devant lui, vers h, si son pied la touche dans dt s ; large : il peut s'en écarter. P.avance : son avance sur le premier adversaire. */
export function poussee(m, j, h, dt = 0, large = true) {
  const K = POUSSEE, b = m.balle, bx = b.p.x + b.v.x * dt, bz = b.p.z + b.v.z * dt, s = hypot(j.v.x, j.v.z);
  gP.note = -Infinity; gP.avance = -9;
  for (const a of large ? K.angle : K.droit) {
    const ux = sin(h + a), uz = cos(h + a);
    for (const D of K.loin) {
      const x = bx + ux * D, z = bz + uz * D;
      if (Math.abs(x) > DEDANS - K.bord || Math.abs(z) > LB - K.fond) break;
      const t = tempsCourse(j, x, z, CORPS.vSprint, K.jambe) + K.part, v = Math.max(forcePour(D, t), s + K.plus);
      if (v > K.max) continue;
      const av = avanceSur(m, j.e, bx, bz, x, z, v, 1), n = K.note[0] * Math.min(av, K.note[1]) - K.note[2] * Math.abs(a) + K.note[3] * D;
      if (n > gP.note) { gP.note = n; gP.avance = av; gP.h = h + a; gP.v = v; gP.t = t; }
    }
  }
  return gP;
}
/** (31/12) Le pied est à la balle : elle file devant lui, et il va la chercher. */
export function jouerPoussee(m, j, a) {
  const b = m.balle, P = poussee(m, j, a.h, 0, !!a.large), oui = P.note > -Infinity, h = oui ? P.h : a.h, v = oui ? P.v : clamp(hypot(j.v.x, j.v.z) + 1.6, 3.5, 7.5);
  b.v.x = sin(h) * v; b.v.z = cos(h) * v; b.v.y = 0;
  b.possesseur = null; b.recepteur = j.i;
  j.pont = { file: true, t: m.t, temps: (oui ? P.t : 0.7) + 0.4, non: 0 };
}
/** Le pied est à la balle : elle file d'un côté, il part de l'autre. */
export function jouerGrandPont(m, j, a) {
  const b = m.balle, o = m.joueurs[a.o], N = grand(m, j, o, 0), pres = N.prix >= 9, A = pres ? a : N, h = atan2(o.p.x - j.p.x, o.p.z - j.p.z), L = hypot(o.p.x - b.p.x, o.p.z - b.p.z) || 1e-6;
  const dx = pres ? a.dx : N.x - b.p.x, dz = pres ? a.dz : N.z - b.p.z, D = hypot(dx, dz) || 1e-6, v = A.v; // (l'autre trop près d'elle à présent : comme prévu quand il l'a décidé)
  b.v.x = (dx / D) * v; b.v.z = (dz / D) * v; b.v.y = 0;
  b.possesseur = null; b.recepteur = j.i; j.horsAimant = m.t + 0.25;
  j.recup = Math.max(j.recup, Math.min(0.75 * A.t, L / v + 0.2));
  j.pont = { o: o.i, c: A.c, ux: (o.p.x - b.p.x) / L, uz: (o.p.z - b.p.z) / L, t: m.t, non: 0, temps: A.t + 0.6, large: GRAND.large };
  j.partiT = m.t; (j.derniers ??= []).unshift('grandPont'); j.derniers.length = Math.min(3, j.derniers.length);
  m.ev('dribble', { j: j.i, nom: 'grandPont', cote: A.c });
  // (pris, il tend la jambe vers elle ; pas dupe, il se retourne et va la chercher : elimine.js)
  if (!o.gardien && (o.mode === 'loco' || o.mode === 'frein')) leurrer(m, j, [o], 'grandPont', GRAND.force, A.c, h, GRAND.plus, GRAND.kv);
}

/** (23/12) À chaque pas, pour celui à qui elle passe entre les pieds : il les referme trop tard. */
export function pasPonte(m, o) {
  const P = o.ponte;
  if (P.ferme || m.t < P.passe - PONT.ferme) return;
  P.ferme = true;
  // (24/12 : il avait mordu ; tout son poids est sur une jambe, c'est l'autre qui revient, trop tard)
  if (o.mode === 'loco' || o.g?.type === 'elimine') { o.prisT = m.t; eliminer(m, m.joueurs[P.de], o, 'petitPont', -P.c * P.uz, P.c * P.ux, o.g?.nom === 'mord' ? 'referme' : null); }
}

/** À chaque pas : il attend l'ouverture ; puis il contourne l'autre et va chercher sa balle derrière lui. Vrai : il n'aura ni la place ni le moment, un autre geste. */
export function pasPont(m, j) {
  if (j.prepa?.nom === 'pont') return attendre(m, j);
  if (j.prepa?.nom === 'grandPont') return approcher(m, j);
  const P = j.pont; if (!P) return false;
  if (P.leve) { sousElle(m, j, P); return false; }
  const b = m.balle, o = m.joueurs[P.o], it = j.int, Vt = j.veut;
  if (b.possesseur != null || b.garde != null || b.dernier !== j.i || j.mode !== 'loco' || it.action || j.demande || m.t - P.t > (P.temps ?? PONT.temps)) { j.pont = null; return false; }
  const a = o ? (j.p.x - o.p.x) * P.ux + (j.p.z - o.p.z) * P.uz : 0; // (négatif : pas encore à sa hauteur ; personne : la touche longue, il file droit sur elle)
  let x, z;
  if (P.large || P.file) {
    // (grand pont : à côté de lui, puis tout de suite là où la balle sera quand il y arrivera)
    if (o && a < GRAND.tot) { x = o.p.x + P.c * P.uz * P.large; z = o.p.z - P.c * P.ux * P.large; }
    else { eS.x = b.p.x; eS.z = b.p.z; for (let i = 0; i < 3; i++) balleApres(b, clamp(course(hypot(eS.x - j.p.x, eS.z - j.p.z) - 0.4, hypot(j.v.x, j.v.z)) - GRAND.tourne, 0.1, 1.4), eS); x = eS.x; z = eS.z; }
  } else if (a < PONT.passe) { x = o.p.x + P.c * P.uz * PONT.cote + P.ux * 0.3; z = o.p.z - P.c * P.ux * PONT.cote + P.uz * 0.3; }
  else { x = b.p.x + b.v.x * 0.22; z = b.p.z + b.v.z * 0.22; }
  const dx = x - j.p.x, dz = z - j.p.z, L = hypot(dx, dz) || 1e-6;
  if (Vt?.t === m.t && Vt.a > 0.4 && (Vt.dx * dx + Vt.dz * dz) / L < -0.35) { P.non++; if (P.non > 14) { j.pont = null; return false; } } else P.non = 0;
  it.dx = dx / L; it.dz = dz / L; it.allure = 1; it.sprint = 1; it.vaBalle = true; it.contenir = false; it.protege = false; it.charge = false;
  return false;
}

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
