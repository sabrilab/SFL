// Les parades du gardien, écrites (23/12, Bola : « on fait une grosse passe sur le gardien parce que c'est important. Faut qu'il soit
// plus dynamique, plus réactif, plus présent, plus naturel »). Avant, une capture se jouait telle quelle : la même longue détente pour un
// tir à 40 cm comme à 1,40 m, partie d'un corps figé, et la balle arrivait sur un gardien qui n'avait pas encore levé les mains.
//
// Ici, une parade se calcule à l'instant où il la décide, d'après l'endroit et l'instant où la balle passera (preparer), puis tout son
// corps se lit à chaque instant (corpsParade) : le bassin, le buste qui se couche, les deux mains, les deux pieds. La simulation y teste
// la balle, le rendu (rendu/gardien-corps.js) y pose le squelette : ce qu'on voit est ce qui touche.
//
//   · le plongeon : il se charge sur la jambe du côté où il part, pousse, son bassin vole (la pesanteur, rien d'autre), ses mains sont sur
//     la balle à l'instant dit, il retombe sur l'avant-bras, l'épaule et la hanche, glisse, et se relève sur une main et un genou (la
//     capture k_low, seule reprise) ; loin de lui, une seule main, dix centimètres de plus ;
//   · debout : de face, au-dessus de la tête, au ras du sol, la fente (un grand pas de côté, le buste qui descend), le pied, et la croix
//     (bras et jambes écartés, de tout près) : il est prêt pour la suivante en une demi-seconde.
//
// Ce qu'il peut : ses jambes poussent à POUSSE.a, son buste se couche à POUSSE.lacher au plus, ses bras se tendent en POUSSE.bras s. Trop
// loin ou trop tard, il fait le même geste, et ses gants restent courts.
//
// Le repère d'une parade : D.cap, où il regarde ; x, le côté où il part (D.c : 1 sa gauche, -1 sa droite), y le haut, z devant lui ; l'origine,
// l'aplomb de son bassin (k.p). Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { acos, atan2, cos, exp, log, sin } from './maths.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const DEG = Math.PI / 180, G = 9.81;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const puis = (u, e) => (u <= 0 ? 0 : u >= 1 ? 1 : exp(e * log(u)));
/** De a (vitesse va) à b (vitesse vb) quand u va de 0 à 1 ; les vitesses en mètres sur toute la durée. */
const relier = (u, a, b, va, vb) => { const u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + va * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + vb * (u3 - u2); };

/** Son corps (m) : le milieu des hanches debout et en position, l'épaule au-dessus des hanches, le bras jusqu'au creux de la main. */
export const CORPS_G = { debout: 0.893, pret: 0.735, sol: 0.15, epaule: 0.44, largeur: 0.156, bras: 0.6, tete: 0.72, jambe: 0.79 };
/** Ce que ses muscles savent faire (m, m/s, m/s², rad/s, s). */
export const POUSSE = { a: 17, v: 2.8, monte: 1.9, tombe: 15, lacher: 430 * DEG, bras: 0.32, court: 0.4, long: 1.01, uneMain: 0.05, glisse: 7.5 };
/** Ses mains, prêtes : au milieu, vues du bassin (m). */
const PRET = { large: 0.25, y: 0.12, z: 0.4 };

/** Le relevé : la capture k_low, de `de` à `a` (s de clip) à `taux` ; le chemin de son bassin pendant ce temps (m, tous les 0,1 s : de côté, devant). */
export const RELEVE = {
  de: 1.25, a: 2.42, taux: 1.42,
  x: [1.155, 1.175, 1.172, 1.156, 1.133, 1.072, 0.945, 0.78, 0.648, 0.545, 0.45, 0.37, 0.312],
  z: [0.42, 0.43, 0.445, 0.446, 0.446, 0.455, 0.47, 0.495, 0.55, 0.605, 0.62, 0.63, 0.64],
};
const surTable = (T, x) => { const i = clamp(Math.floor(x), 0, T.length - 2), u = clamp(x - i, 0, 1); return T[i] + (T[i + 1] - T[i]) * u; };

/** Ce que ses mains atteignent (m, du bassin aux gants), tendu depuis T s. */
const allonge = (T, une) => POUSSE.court + (POUSSE.long - POUSSE.court) * Math.min(1, T / POUSSE.bras) + (une ? POUSSE.uneMain * Math.min(1, T / 0.16) : 0);
/** Ce que son bassin a parcouru au bout de T s de poussée ; q : déjà chargé de ce côté (0 à 1). */
const elan = (T, q) => { const tv = POUSSE.v / POUSSE.a, d = T < tv ? 0.5 * POUSSE.a * T * T : 0.5 * POUSSE.v * tv + POUSSE.v * (T - tv); return d + 0.04 + 0.08 * q; };
/** Jusqu'où il va de côté (m) en T s, vers une balle à la hauteur Y : pour savoir quand partir. */
export function portee(T, Y, q = 0) {
  const yc = bassinA(Y, T), R = allonge(T, true), dy = clamp(Y - yc, -0.9 * R, 0.9 * R);
  return elan(T, q) + Math.sqrt(R * R - dy * dy);
}
/** Jusqu'où il va à deux mains, en T s. */
export function deuxMains(T, Y, q = 0) {
  const R = allonge(T, false), dy = clamp(Y - bassinA(Y, T), -0.9 * R, 0.9 * R);
  return 0.85 * elan(T, q) + Math.sqrt(R * R - dy * dy);
}
/** La hauteur de son bassin quand ses mains sont sur une balle à la hauteur Y, au bout de T s : ce que la pesanteur et ses jambes permettent. */
const bassinA = (Y, T) => clamp(0.27 + 0.44 * Y, CORPS_G.pret - 0.05 - 0.5 * POUSSE.tombe * T * T, CORPS_G.pret + 0.02 + POUSSE.monte * T);

/** Les parades debout : le pas de côté (part de la distance, m au plus), le bassin (m), le buste (degrés de côté), jusqu'où (s après la balle). */
const DEBOUT = {
  face: { pas: 1, max: 0.5, bas: 0.72, penche: 6, tient: 0.34, rend: 0.24 },
  haut: { pas: 1, max: 0.55, bas: 0.9, penche: 4, tient: 0.26, rend: 0.26 },
  ramasse: { pas: 1, max: 0.4, bas: 0.41, penche: 0, tient: 0.3, rend: 0.32 },
  fente: { pas: 0.48, max: 0.4, bas: 0.5, penche: 34, tient: 0.16, rend: 0.3 },
  pied: { pas: 0.16, max: 0.16, bas: 0.66, penche: -9, tient: 0.12, rend: 0.26 },
  croix: { pas: 0.2, max: 0.16, bas: 0.5, penche: 0, tient: 0.3, rend: 0.3 },
};

/**
 * La parade de nom `nom` vers le point (L de son côté c, Y de haut, Z devant lui), que la balle atteint dans T s. q : de combien il s'est
 * déjà chargé de ce côté ; v et f : sa vitesse vers ce côté et devant lui (m/s) ; couche : il se couche sur elle, dans les pieds de l'autre ; borne : son bassin ne va pas plus loin de ce côté, glissade comprise (m : il plonge vers son propre but) ; une : une main au lieu de deux ('S' : celle du côté où il part, 'O' : l'autre).
 */
export function preparer(nom, { cap, c, L, Y, Z = 0.3, T, q = 0, v = 0, f = 0, une = null, couche = false, borne = Infinity }) {
  T = Math.max(0.05, T);
  // (une balle plus loin devant lui que ses bras : tout son corps y va)
  const F = clamp(Z - 0.36, 0, 0.05 + 3 * T);
  const D = { nom, cap, c, L, Y: Math.max(0.1, Y), Z: Math.min(0.6, Z - F), F, f: clamp(f, -2.5, 3.5), T, q, v: clamp(v, -1.5, 2.8), une, couche, borne, y0: CORPS_G.pret - 0.05 * q, r0: (4 + 10 * q) * DEG, cx: 0, cy: 0, capte: null, re: null, tVise: Math.max(0.05, T), manque: 0 };
  if (nom === 'plongeon') plongeon(D); else debout(D);
  // (trop court : ses bras finissent de se tendre vers elle, juste après son passage)
  D.cx = 0; D.cy = 0;
  if (D.manque > 0.02) {
    const ax = L - D.S, ay = D.Y - D.yc, k = Math.min(1, allonge(1, true) / (Math.sqrt(ax * ax + ay * ay) || 1));
    D.cx = ax * k - (D.portee - D.S); D.cy = ay * k - (D.yh - D.yc);
  }
  return D;
}

function plongeon(D) {
  const { T } = D, R = allonge(T, !!D.une);
  D.yc = bassinA(D.Y, T);
  // (une balle bien plus haute ou plus basse que ses hanches : ce qu'il lui reste de bras de côté)
  const dy = clamp(D.Y - D.yc, -0.9 * R, 0.9 * R), H = Math.sqrt(R * R - dy * dy), peut = elan(T, D.q) + Math.max(0, D.v) * T * 0.5;
  D.S = D.couche ? clamp(D.L - 0.8 * H, -0.45, peut) : clamp(D.L - H, 0.2 * D.L, peut);
  if (D.S > D.borne) D.S = D.borne;
  D.portee = Math.min(D.L, D.S + H); D.manque = D.L - D.portee; D.yh = D.yc + dy;
  // il pousse de plus en plus ; lancé, il garde son élan
  D.vS = D.couche ? 0.4 : clamp((1.5 * D.S) / T, 0.7, POUSSE.v + 0.6);
  D.vY = clamp(((D.yc - D.y0) / T) * 1.25 - 0.3 * G * T, -3.2, 1.6);
  // le buste, vers la balle, à la vitesse où il peut se coucher ; à terre, sur le côté
  // (une balle plus proche que ses bras tendus : c'est le buste qui reste en retrait, pas les bras qui se plient)
  const hd = Math.max(0.2, Math.sqrt((D.portee - D.S) * (D.portee - D.S) + dy * dy)), e = CORPS_G.epaule, recul = D.couche ? 0 : 0.9 * acos(clamp((e * e + hd * hd - 0.25) / (2 * e * hd), -1, 1)) * lisse((D.Y - 0.35) / 0.4);
  D.rc = clamp(0.92 * atan2(D.portee - D.S, dy) - recul, (8 + 14 * lisse((D.L - 0.7) / 0.4)) * DEG, Math.min(100 * DEG, D.r0 + POUSSE.lacher * T + 8 * DEG));
  // il retombe : la pesanteur ; puis il glisse
  const h = Math.max(0.01, D.yc - CORPS_G.sol), vol = (D.vY + Math.sqrt(D.vY * D.vY + 2 * G * h)) / G;
  D.Tl = T + Math.max(0.05, vol); D.vL = Math.max(-3.4, D.vY - G * vol);
  if (D.borne < 9) { const b = D.Tl - T, G2 = POUSSE.glisse; D.vS = Math.min(D.vS, G2 * (Math.sqrt(b * b + (2 * Math.max(0, D.borne - D.S)) / G2) - b)); }
  D.xl = D.S + D.vS * (D.Tl - T); D.Tg = D.vS / POUSSE.glisse;
  // (le corps est à plat un peu après la hanche ; il ne se relève pas avant)
  D.Tr = D.Tl + Math.max(0.17, 0.62 * D.Tg) + 0.05;
  D.fin = D.Tr + (RELEVE.a - RELEVE.de) / RELEVE.taux;
}
function debout(D) {
  const M = DEBOUT[D.nom], { T } = D;
  // (en un dixième de seconde, un pas ne fait pas plus de trente centimètres)
  D.S = Math.min(M.pas * D.L, M.max, 0.05 + 2.9 * T); D.portee = D.L;
  D.yc = D.nom === 'haut' ? clamp(D.Y - 1, 0.78, CORPS_G.debout + 0.05 + Math.min(0.3, 1.5 * T)) : D.nom === 'face' ? clamp(0.72 + 0.35 * (D.Y - 1.05), 0.56, 0.84) : D.nom === 'fente' ? clamp(0.42 + 0.26 * D.Y, 0.44, 0.72) : M.bas;
  D.yc = Math.max(D.yc, D.y0 - 0.02 - 0.5 * POUSSE.tombe * T * T);
  // (24/12 : pas plus haut que ses bras ; il cueillait à trois mètres une balle piquée par-dessus lui)
  D.yh = D.nom === 'haut' ? Math.min(D.Y, D.yc + allonge(T, false)) : D.Y; D.rc = (M.penche * DEG + clamp((D.L - D.S - 0.1) * 0.5, 0, 0.35));
  if (D.nom === 'fente') D.rc = clamp(atan2(D.L - D.S, D.Y - D.yc) * 0.55, 14 * DEG, 52 * DEG);
  // ce que ses bras atteignent de là
  if (D.nom !== 'pied' && D.nom !== 'croix') { const R = allonge(T, false), H = Math.sqrt(Math.max(0.04, R * R - (D.Y - D.yc) * (D.Y - D.yc))); D.portee = Math.min(D.L, D.S + Math.max(0.35, H)); D.manque = D.L - D.portee; }
  D.Tr = D.T + M.tient; D.fin = D.Tr + M.rend;
}

/** Il l'a dans les mains : couché, il se referme dessus et reste au sol un instant. */
export function garder(D, t) {
  D.capte = t;
  if (D.nom === 'plongeon' && t < D.Tr) { D.Tr += 0.28; D.fin += 0.28; }
}
/** (Il est parti avant le tir, du bon côté.) Ses mains quittent le chemin qu'elles prenaient pour la balle, qui passera en (L, Y) dans T s. */
export function recaler(D, t, L, Y, T) {
  const o = corpsParade(D, t, tmpC), R = POUSSE.long + POUSSE.uneMain, x = o.x;
  // où sera son bassin à cet instant-là : ce que ses bras atteignent de là
  const p = corpsParade(D, t + T, tmpC), dy = clamp(Y - p.y, -0.95 * R, 0.95 * R), H = Math.sqrt(R * R - dy * dy);
  D.re = { t, T: Math.max(0.05, T), L: clamp(L, p.x - 0.2, p.x + H), Y: p.y + dy };
  D.manque = Math.abs(L - D.re.L); D.tVise = t + D.re.T;
  return x;
}

const V = () => ({ x: 0, y: 0, z: 0 });
/** Une lecture neuve de corpsParade. x, z : ce que son bassin a parcouru (de côté, devant) ; le reste, vu de l'aplomb du bassin. */
export const corpsNeuf = () => ({ x: 0, z: 0, y: 0, r: 0, sol: 0, releve: -1, epaule: V(), tete: V(), m: V(), mS: V(), mO: V(), pS: V(), pO: V() });
const tmpC = corpsNeuf();

/** Tout son corps à l'instant t (s) de la parade D, dans o. */
export function corpsParade(D, t, o) {
  const { T } = D, plonge = D.nom === 'plongeon', u = clamp(t / T, 0, 1);
  o.releve = -1; o.sol = 0;
  // (devant lui : il va jusqu'à elle, et s'arrête)
  o.z = relier(clamp(t / (T + 0.12), 0, 1), 0, D.F, D.f * (T + 0.12), 0);
  // ── le bassin et le buste ──
  if (plonge) {
    if (t <= T) {
      o.x = relier(u, 0, D.S, D.v * T, D.vS * T); o.y = relier(u, D.y0, D.yc, 0, D.vY * T);
      o.r = D.r0 + (D.rc - D.r0) * (0.45 * u + 0.55 * lisse(u));
    } else if (t <= D.Tl) {
      const s = t - T, w = s / (D.Tl - T);
      o.x = D.S + D.vS * s; o.y = D.yc + D.vY * s - 0.5 * G * s * s;
      o.r = D.rc + (87 * DEG - D.rc) * (0.4 * w + 0.6 * lisse(w));
    } else {
      const s = Math.min(t, D.Tr) - D.Tl, g = Math.min(s, D.Tg);
      o.x = D.xl + D.vS * g - 0.5 * POUSSE.glisse * g * g; o.y = CORPS_G.sol + 0.016 * sin(Math.min(1, s / 0.16) * Math.PI) * Math.min(1, -D.vL / 2.4);
      o.r = 87 * DEG; o.sol = lisse(s / 0.08);
    }
    if (t > D.Tr) {
      const w = clamp((t - D.Tr) * RELEVE.taux, 0, RELEVE.a - RELEVE.de), k = w * 10;
      o.releve = RELEVE.de + w; o.x += surTable(RELEVE.x, k) - RELEVE.x[0]; o.z += surTable(RELEVE.z, k) - RELEVE.z[0];
      const h = lisse((w - 0.35) / 0.75); o.y = CORPS_G.sol + (CORPS_G.pret - CORPS_G.sol) * h; o.r = 87 * DEG * (1 - lisse((w - 0.1) / 0.45)); o.sol = 1 - h;
    }
  } else {
    const b = 1 - lisse((t - D.Tr) / (D.fin - D.Tr));
    o.x = relier(u, 0, D.S, D.v * T, 0); o.y = D.y0 + (D.yc - D.y0) * lisse(u) * b; o.r = (D.r0 + (D.rc - D.r0) * lisse(u)) * b;
    if (D.nom === 'haut' && t > T) { const s = t - T, saut = Math.max(0, D.yc - CORPS_G.debout); o.y = Math.min(o.y, Math.max(CORPS_G.pret, D.yc - (saut > 0 ? 0.5 * G * s * s : 0))); }
  }
  const sr = sin(o.r), cr = cos(o.r);
  o.epaule.x = CORPS_G.epaule * sr; o.epaule.y = o.y + CORPS_G.epaule * cr; o.epaule.z = 0.04;
  o.tete.x = CORPS_G.tete * sr; o.tete.y = o.y + CORPS_G.tete * cr; o.tete.z = 0.08;
  // ── les mains : de la garde à la balle, puis à terre avec lui, ou contre la poitrine avec elle ──
  let hx, hy, hz;
  const bras = 1 - puis(1 - u, 1.7), vers = 0.35 * bras + 0.65 * lisse(u); // (elles partent les premières)
  const X = D.portee, gx = 0.12 * D.q;
  hx = gx + (X - D.S - gx) * vers; hy = D.y0 + PRET.y + (D.yh - D.y0 - PRET.y) * vers; hz = PRET.z + (D.Z - PRET.z) * vers;
  if (D.manque > 0.02) { const w = lisse((t - T + 0.02) / 0.12); hx += D.cx * w; hy += D.cy * w; }
  if (t > T) {
    // (elles suivent le corps : leur place, vue de lui, à l'instant de la balle ; puis devant lui, pour amortir)
    const s = plonge ? lisse((t - T) / Math.max(0.12, D.Tl - T + 0.04)) : lisse((t - T) / 0.3);
    const ax = plonge ? CORPS_G.epaule * sr + 0.56 * sin(Math.min(o.r + 0.12, 1.75)) : D.capte == null ? 0 : 0.12, ay = plonge ? Math.max(0.09, o.y + CORPS_G.epaule * cr + 0.56 * cos(Math.min(o.r + 0.12, 1.75))) : o.y + PRET.y, az = plonge ? 0.24 : PRET.z;
    hx += (ax - hx) * s; hy += (ay - hy) * s; hz += (az - hz) * s;
  }
  if (o.releve >= 0) { const w = 1 - o.sol; hx += (0.1 - hx) * w; hy += (o.y + PRET.y - hy) * w; hz += (PRET.z - hz) * w; }
  if (D.re && t > D.re.t) {
    const w = lisse((t - D.re.t) / D.re.T) * (1 - lisse((t - D.re.t - D.re.T - 0.05) / 0.25));
    hx += (D.re.L - o.x - hx) * w; hy += (D.re.Y - hy) * w; hz += (D.Z - hz) * w;
  }
  if (D.capte != null) {
    // la balle est à lui : il la ramène contre sa poitrine (le relevé : sous le bras du dessus)
    const s = lisse((t - D.capte) / 0.32), px = 0.27 * sr + 0.02, py = Math.max(0.13, o.y + 0.27 * cr);
    hx += (px - hx) * s; hy += (py - hy) * s; hz += (0.29 - hz) * s;
  }
  o.m.x = hx; o.m.y = Math.max(0.06, hy); o.m.z = hz;
  mainsDe(D, t, u, o);
  piedsDe(D, t, u, o);
  return o;
}

/** Les deux mains autour du point visé ; ou une seule dessus, l'autre qui équilibre ; ou les deux écartées. */
function mainsDe(D, t, u, o) {
  const { mS, mO, m } = o, k = lisse(u), r = clamp(o.r, 0, 1.6);
  // (debout, la balle repoussée : elles redescendent en s'écartant)
  const j = k * (D.nom !== 'plongeon' && D.capte == null ? 1 - lisse((t - D.T - 0.04) / 0.24) : 1), e = PRET.large * (1 - j) + 0.085 * j;
  // (à deux mains, l'une au-dessus de l'autre quand le corps est couché, côte à côte quand il est droit)
  const lx = cos(r), ly = sin(r);
  mS.x = m.x + e * lx; mS.y = Math.max(0.05, m.y - e * ly); mS.z = m.z; mO.x = m.x - e * lx; mO.y = m.y + e * ly; mO.z = m.z;
  const apres = t > D.T ? 1 - lisse((t - D.T - 0.03) / 0.22) : 1;
  if (D.une && D.capte == null) {
    const A = D.une === 'S' ? mS : mO, B = D.une === 'S' ? mO : mS, w = k * apres;
    A.x += (m.x - A.x) * w; A.y += (m.y - A.y) * w;
    // l'autre : pliée, devant la tête (la main du dessus) ou devant la poitrine
    const sr = sin(o.r), cr = cos(o.r), h = D.une === 'S' ? 0.52 : 0.4, d = D.une === 'S' ? 0.3 : 0.12;
    const bx = h * sr + (D.une === 'S' ? -d * cr : d * cr), by = o.y + h * cr + (D.une === 'S' ? d * sr : -d * sr);
    B.x += (bx - B.x) * w; B.y += (Math.max(0.08, by) - B.y) * w; B.z += (0.32 - B.z) * w;
  } else if (D.nom === 'croix' || D.nom === 'pied') {
    const w = k * (1 - lisse((t - D.Tr) / (D.fin - D.Tr))), l = D.nom === 'croix' ? 0.68 : 0.52, y = D.nom === 'croix' ? 0.42 : 0.78;
    mS.x += (l - mS.x) * w; mS.y += (y - mS.y) * w; mS.z += (0.2 - mS.z) * w; mO.x += (-l - mO.x) * w; mO.y += (y + 0.06 - mO.y) * w; mO.z += (0.2 - mO.z) * w;
  }
}
/** Les deux chevilles : plantées là d'où il part, puis derrière lui en l'air, puis au sol. */
function piedsDe(D, t, u, o) {
  const { pS, pO } = o;
  if (D.nom === 'plongeon') {
    // la jambe du côté où il part pousse jusqu'aux deux tiers de l'élan ; l'autre a déjà quitté l'herbe
    const lS = clamp((t - 0.72 * D.T) / 0.16, 0, 1), lO = clamp((t - 0.42 * D.T) / 0.16, 0, 1), J = CORPS_G.jambe;
    const rS = Math.min(o.r * 0.96, 1.52), rO = Math.min(o.r * 0.86, 1.36);
    pS.x = (0.17 - o.x) * (1 - lS) - J * sin(rS) * lS; pS.y = 0.1 * (1 - lS) + Math.max(0.08, o.y - J * cos(rS)) * lS; pS.z = 0;
    pO.x = (-0.2 - o.x) * (1 - lO) - 0.68 * sin(rO) * lO; pO.y = 0.1 * (1 - lO) + Math.max(0.1, o.y + 0.12 - 0.66 * cos(rO)) * lO; pO.z = 0.1 * lO;
    if (o.releve >= 0) { const w = lisse((o.releve - RELEVE.de) / 0.5); pS.x += (-0.45 * o.sol + 0.1 - pS.x) * w; pO.x += (-0.55 * o.sol - 0.15 - pO.x) * w; pS.y += (0.1 - pS.y) * w; pO.y += (0.1 - pO.y) * w; }
    return;
  }
  const w = lisse(u) * (1 - lisse((t - D.Tr) / (D.fin - D.Tr)));
  pS.x = 0.22; pS.y = 0.1; pS.z = 0; pO.x = -0.22; pO.y = 0.1; pO.z = 0;
  if (D.nom === 'pied') { pS.x += (D.L - D.S - pS.x) * w; pS.y += (Math.max(0.1, D.Y) - 0.1) * w; pS.z += 0.24 * w; }
  if (D.nom === 'croix') { pS.x += 0.34 * w; pO.x -= 0.2 * w; pS.z += 0.12 * w; }
  if (D.nom === 'fente') { pS.x += clamp(D.L * 0.5, 0.1, 0.36) * w; pO.x -= 0.14 * w; }
}
