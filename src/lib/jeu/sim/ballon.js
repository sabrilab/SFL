// Le ballon du jeu : un objet libre, toujours. Personne ne pose sa position (sauf dans les mains du gardien qui le
// tient) : les joueurs le touchent par des impulsions (gestes.js), et ce fichier l'intègre au pas fixe.
//
// Physique (constantes.js, BALLON) :
//   en l'air   gravité, traînée −k_d |v| v (avec la crise de traînée : C_d de 0,45 à 0,25 entre 9 et 13 m/s), effet
//              Magnus (ρA/2m) C_L |v|² (ω̂ × v̂) avec C_L = min(0,22 ; 0,7 R|ω|/|v|), la rotation qui s'amortit (τ = 6 s) ;
//   au rebond  restitution qui baisse avec la vitesse, frottement de Coulomb au point de contact : la rotation change,
//              une balle brossée repart de côté, un rétro-effet freine ;
//   au sol     glissement jusqu'au roulement (μ = 0,40), puis résistance au roulement (μ_r = 0,11, synthétique) ;
//   panneaux   (0,95 m) restitution 0,66 − 0,006 |v_n| ; au-dessus, le filet (jusqu'à 6,15 m) amortit presque tout ;
//   buts       poteaux et barre en cylindres (r = 5 cm, e = 0,55), filets du but (e = 0,10), fermés de l'extérieur.
//   chocs      (23/12) chaque choc un peu fort (pied, tête, corps, sol, poteau, barrière, gants) laisse une trace, b.ecrase : le
//              mouvement n'en dépend pas, mais la vue y lit la forme que prend le ballon (rendu/ballon-choc.js) ;
//   (bola-app#32, lot C) une balle entrée dans un but (b.filet = le côté) est dans la poche de son filet : le toit
//              incliné, le fond incliné et les côtés (le cadre des tubes, constantes.js BUT_COIN) cèdent comme un ressort
//              amorti au-delà du critique (BALLON.poche) ; la maille agrippe la balle, qui s'enfonce, est retenue puis
//              retombe, sans traverser ni rebondir, et jamais jusqu'au panneau du fond.
// Le déplacement d'un pas est découpé en sous-pas de 5 cm au plus : à 30 m/s, rien ne traverse un poteau ni un panneau.
// Le but est compté quand le ballon entier a passé la ligne entre les poteaux et sous la barre (on ne peut entrer dans
// la cage que par devant), sans tirage au sort. Un ballon arrêté dans un coin plus de 1,5 s reçoit une petite poussée
// vers le centre (anti-blocage, compté par le banc).
//
// Rien ici ne dépend de three ni du DOM : le même code tourne dans la page, dans le banc node et dans la prédiction du
// gardien (predire), qui rejoue l'intégrateur sur une copie.
import { PAS, G, BALLON as B, BX, BZ, LB, BUT_DL, BUT_H, BUT_P, BUT_COIN, HAUT_FILET, TERRAIN, BARRIERE, suivreTerrain } from './constantes.js';
import { exp, hypot } from './maths.js';

const R = B.R;
const COTES = [-1, 1];
const KI = (B.masse * R * R) / B.inertie; // m R² / I = 1,5 pour une sphère creuse

export function creerBalle() {
  return {
    p: { x: 0, y: R, z: 0 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 },
    garde: null,          // le gardien qui la tient (index), ou null
    dernier: null, dernierT: -9, // le dernier joueur à l'avoir touchée, et quand
    priseT: -9,           // (22/12) quand un tacle debout l'a prise au porteur (contacts.js, vientDePrendre)
    possesseur: null,     // le joueur qui la conduit (dernier toucher contrôlé), ou null
    recepteur: null,      // le destinataire d'une passe en cours
    service: null,        // (23/12) où une passe au sol lui est servie : { i (lui), x, z, b (quand elle est partie) } (vision.js)
    tir: null,            // la frappe en cours vers un but : { e (équipe qui frappe), t0 }
    filet: null,          // (bola-app#32, lot C) le but où elle est entrée (−1 ou 1 : le côté), dans la poche de son filet
    coinT: 0,             // temps passé arrêtée dans un coin
    sol: true,            // au sol (roule ou glisse)
    loin: BARRIERE.loin,  // (29/12) jusqu'où elle roule derrière elles (lieux.js)
    ouvert: 0,            // (15/12) en plein air (le city de l'hippodrome) : la hauteur des barrières, sans filet au-dessus ; 0 en salle
    dehors: false,        // (15/12) passée par-dessus une barrière : elle est dans l'herbe, hors du terrain
    choc: { n: 0, x: 0, y: 0, z: 0 }, // (23/12) pendant un pas : contre quoi elle a buté (0 rien, 1 dur, 2 un filet, 3 un corps), et où elle était
    ecrase: null,         // (23/12) le dernier choc un peu fort, pour la vue (ecraser)
  };
}

/**
 * (23/12, Bola : « une grosse passe de chantier sur le ballon, pour qu'il soit cohérent, quand on tire, qu'il prend une forme ») Un choc :
 * le ballon s'écrase contre ce qui le pousse, puis reprend sa forme. (nx, ny, nz) : la direction, de longueur 1, où il est poussé ; v : de
 * combien sa vitesse change le long d'elle (m/s) ; t : l'instant du contact (m.t) ; fixe : ce qui le touche ne bouge pas (le sol, un poteau,
 * une barrière) ; un pied, une tête ou des gants l'accompagnent. (px, py, pz) : où il est quand on le touche. vole : à l'instant t, depuis
 * combien de temps il en est reparti (un pied le frappe au début du pas : à la fin, quand le pied est dessiné dessus, il a un pas
 * d'avance ; la vue l'y retient). Rien ne change à son mouvement.
 */
export const ECRASE = { des: 3, max: 0.3, par: 0.0105, amorti: 0.55 };
export function ecraser(b, nx, ny, nz, v, t, fixe = false, px = b.p.x, py = b.p.y, pz = b.p.z, vole = fixe ? 0 : PAS) {
  if (!(v > ECRASE.des)) return;
  b.ecrase = { j: b.dernier, x: nx, y: ny, z: nz, a: Math.min(ECRASE.max, ECRASE.par * v), vb: Math.max(0, b.v.x * nx + b.v.y * ny + b.v.z * nz), t, fixe, px, py, pz, vole };
}
const avantPas = { px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, tenu: false };
/** Avant et après un pas du monde (monde.js) : ce qui a changé la vitesse du ballon d'un coup est un choc, d'où qu'il vienne. */
export function avantChoc(b) {
  const A = avantPas;
  A.px = b.p.x; A.py = b.p.y; A.pz = b.p.z; A.vx = b.v.x; A.vy = b.v.y; A.vz = b.v.z; A.tenu = b.garde != null;
  b.choc.n = 0;
}
export function apresChoc(b, t) {
  const A = avantPas, C = b.choc, v = b.v;
  // (tenu et lancé : le geste est long, il ne s'écrase pas ; dans un filet, la toile le retient en douceur)
  if (A.tenu || C.n === 2 || (b.filet != null && !C.n) || (b.ecrase && b.ecrase.t > t - PAS / 2)) return;
  const dx = v.x - A.vx, dy = v.y - A.vy, dz = v.z - A.vz, d = hypot(dx, dy, dz);
  if (d < ECRASE.des) return;
  // (posé ailleurs d'un coup : une remise en jeu, un engagement)
  const va = hypot(A.vx, A.vy, A.vz), saut = hypot(b.p.x - A.px, b.p.y - A.py, b.p.z - A.pz);
  if (saut > (va + hypot(v.x, v.y, v.z)) * PAS + 0.3) { b.ecrase = null; return; }
  if (C.n === 1) ecraser(b, dx / d, dy / d, dz / d, d, t - PAS + Math.min(PAS, hypot(C.x - A.px, C.y - A.py, C.z - A.pz) / Math.max(1, va)), true, C.x, C.y, C.z);
  else {
    // (un pied, un corps qui la reçoit cède avec elle : amortie, elle s'écrase bien moins que sous une frappe)
    const f = hypot(v.x, v.y, v.z) < 0.6 * va ? d * ECRASE.amorti : d;
    if (C.n === 3) ecraser(b, dx / d, dy / d, dz / d, f, t, false, b.p.x, b.p.y, b.p.z, 0);
    else ecraser(b, dx / d, dy / d, dz / d, f, t, false, A.px, A.py, A.pz);
  }
}

/** Où sera la balle dans h s, au sol (elle glisse ou roule, et ralentit) ; en l'air, tout droit. */
export function balleApres(b, h, out) {
  const bs = hypot(b.v.x, b.v.z);
  let px = b.p.x, pz = b.p.z;
  if (bs > 1e-3) {
    const glisse = hypot(b.v.x + R * b.w.z, b.v.z - R * b.w.x) > 0.05;
    const dec = b.p.y > R + 0.03 ? 0.01 : ((glisse ? B.muGlisse : 0) + B.muRoule) * G, hh = Math.min(h, bs / dec);
    const dd = bs * hh - 0.5 * dec * hh * hh;
    px += (b.v.x / bs) * dd; pz += (b.v.z / bs) * dd;
  }
  out.x = px; out.z = pz;
  return out;
}
/**
 * (24/12) Le chemin d'une balle au sol, tout droit, poussée à v0 m/s alors qu'elle roulait à `roule` m/s dans ce sens : les mêmes lois que
 * pasBalle (l'air, le glissement jusqu'au roulement, le roulement), t s après.
 */
export function cheminSol(v0, roule, t) {
  let v = v0, w = Math.min(roule, v0), x = 0;
  for (let r = t; r > 1e-6; r -= 1 / 60) {
    const h = Math.min(r, 1 / 60); v -= B.kAir * cd(v) * v * v * h;
    const c = v - w;
    if (c > 0.05) { const dv = Math.min(B.muGlisse * G * h, c / (1 + KI)); v -= dv; w += KI * dv; }
    v = Math.max(0, v - B.muRoule * G * h); if (c <= 0.05) w = v;
    x += v * h;
  }
  return x;
}
/** La vitesse à lui donner pour qu'elle ait fait D m dans T s, si elle roulait déjà à `roule` m/s. */
export function vitesseSol(D, T, roule) {
  if (D <= 0) return 0;
  // (le chemin est presque proportionnel à la vitesse : trois ou quatre corrections suffisent)
  let v = D / T + 1.2 * T;
  for (let i = 0; i < 5; i++) { const e = D - cheminSol(v, roule, T); v = Math.max(0.1, v + (1.12 * e) / T); if (Math.abs(e) < 0.004) break; }
  return Math.min(v, 16);
}
/** La hauteur de la balle dans h s : en l'air, elle retombe et rebondit une fois. */
export function hauteurApres(b, h) {
  if (b.p.y < R + 0.02 && Math.abs(b.v.y) < 0.4) return b.p.y;
  const tb = (b.v.y + Math.sqrt(b.v.y * b.v.y + 2 * G * Math.max(0, b.p.y - R))) / G;
  if (h <= tb) return b.p.y + b.v.y * h - 0.5 * G * h * h;
  const vn = G * tb - b.v.y, r = h - tb;
  return R + Math.max(0, vn * Math.min(1, Math.max(B.enMin, B.enBase - B.enPente * vn)) * r - 0.5 * G * r * r);
}

/**
 * Sort le ballon d'un obstacle (un corps, contacts.js) : il est posé à la distance d du point (cx, cy, cz) le long de
 * la normale (nx, ny, nz), jamais sous le gazon. C'est la seule pose de position permise hors de l'intégrateur, avec
 * l'engagement et les mains du gardien.
 */
export function sortirBalle(b, cx, cy, cz, nx, ny, nz, d) {
  b.p.x = cx + nx * d; b.p.y = Math.max(R, cy + ny * d); b.p.z = cz + nz * d;
  b.choc.n = 3;
}

/**
 * (bola-app#26, lot 2) La balle posée par l'arbitre pour un coup franc (monde.js) : au sol, immobile, sans effet.
 * C'est l'autre pose permise, avec l'engagement.
 */
export function poserBalle(b, x, z) {
  b.p.x = x; b.p.y = R; b.p.z = z;
  b.v.x = 0; b.v.y = 0; b.v.z = 0; b.w.x = 0; b.w.y = 0; b.w.z = 0;
  b.sol = true; b.coinT = 0; b.filet = null; b.dehors = false;
}

/**
 * (23/12) La balle imaginée ailleurs, le temps d'un calcul : où se placerait chacun si le gardien l'avait déjà (monde.js, `pasHors`) ? À remettre
 * aussitôt à sa place, par la même fonction, avec l'endroit et le porteur d'avant.
 */
export function imaginerBalle(b, x, y, z, garde) { b.p.x = x; b.p.y = y; b.p.z = z; b.garde = garde; }

export function copierBalle(b, o = creerBalle()) {
  o.p.x = b.p.x; o.p.y = b.p.y; o.p.z = b.p.z;
  o.v.x = b.v.x; o.v.y = b.v.y; o.v.z = b.v.z;
  o.w.x = b.w.x; o.w.y = b.w.y; o.w.z = b.w.z; o.cl = b.cl || 0;
  o.garde = b.garde; o.sol = b.sol; o.filet = b.filet ?? null; o.ouvert = b.ouvert || 0; o.loin = b.loin; o.dehors = !!b.dehors;
  return o;
}

const cd = (v) => (v <= B.vCrise1 ? B.cdBas : v >= B.vCrise2 ? B.cdHaut : B.cdBas + ((B.cdHaut - B.cdBas) * (v - B.vCrise1)) / (B.vCrise2 - B.vCrise1));

/** Les forces de l'air sur la vitesse (traînée, Magnus), pendant dt. */
function air(b, dt) {
  const v = b.v, s = hypot(v.x, v.y, v.z);
  if (s < 1e-6) return;
  const k = B.kAir * cd(s);
  // traînée
  let ax = -k * s * v.x, ay = -k * s * v.y, az = -k * s * v.z;
  // Magnus : C_L = min(0,22 ; 0,7 R |ω| / |v|) ; direction ω̂ × v̂
  const w = b.w, wn = hypot(w.x, w.y, w.z);
  if (wn > 1e-3) {
    // (15/12) b.cl : une frappe très brossée (l'enroulée visée au doigt, gestes.js) porte plus que le plafond ordinaire
    const cl = Math.min(b.cl || B.clMax, (B.clPente * R * wn) / s);
    const m = (B.kAir * cl * s * s) / (wn * s);
    ax += m * (w.y * v.z - w.z * v.y);
    ay += m * (w.z * v.x - w.x * v.z);
    az += m * (w.x * v.y - w.y * v.x);
  }
  v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
}

/**
 * Un choc contre une surface de normale n (unité, vers le ballon), restitution e, frottement tangent mu (part de
 * l'impulsion normale). Rien si le ballon s'éloigne déjà. Renvoie la vitesse normale d'arrivée (≥ 0).
 */
function choc(b, nx, ny, nz, e, mu) {
  const v = b.v, vn = v.x * nx + v.y * ny + v.z * nz;
  if (vn >= 0) return 0;
  if (vn < -1) { const C = b.choc; C.n = e > 0.15 ? 1 : 2; C.x = b.p.x; C.y = b.p.y; C.z = b.p.z; }
  const jn = -(1 + e) * vn; // impulsion normale par unité de masse
  v.x += jn * nx; v.y += jn * ny; v.z += jn * nz;
  if (mu > 0) {
    // vitesse du point de contact (r = −R n) : v + ω × r
    const rx = -R * nx, ry = -R * ny, rz = -R * nz, w = b.w;
    let cx = v.x + (w.y * rz - w.z * ry), cy = v.y + (w.z * rx - w.x * rz), cz = v.z + (w.x * ry - w.y * rx);
    const cn = cx * nx + cy * ny + cz * nz;
    cx -= cn * nx; cy -= cn * ny; cz -= cn * nz;
    const c = hypot(cx, cy, cz);
    if (c > 1e-6) {
      // le frottement qui annulerait le glissement : Δv = −c / (1 + mR²/I), borné par Coulomb
      const dv = Math.min(c / (1 + KI), mu * jn);
      const tx = -(cx / c) * dv, ty = -(cy / c) * dv, tz = -(cz / c) * dv;
      v.x += tx; v.y += ty; v.z += tz;
      // Δω = (r × Δv) m / I
      const f = KI / (R * R);
      w.x += (ry * tz - rz * ty) * f; w.y += (rz * tx - rx * tz) * f; w.z += (rx * ty - ry * tx) * f;
    }
  }
  return -vn;
}

/** Un cylindre (poteau, barre) : axe passant par (ax, ay, az) de direction unité d (un des axes), rayon r. */
function cylindre(b, ax, ay, az, dx, dy, dz, lmin, lmax, r, e, ev) {
  const p = b.p;
  const qx = p.x - ax, qy = p.y - ay, qz = p.z - az;
  const l = qx * dx + qy * dy + qz * dz;
  if (l < lmin || l > lmax) return;
  const ox = qx - l * dx, oy = qy - l * dy, oz = qz - l * dz;
  const d = hypot(ox, oy, oz), rr = r + R;
  if (d >= rr || d < 1e-9) return;
  const nx = ox / d, ny = oy / d, nz = oz / d;
  p.x += nx * (rr - d); p.y += ny * (rr - d); p.z += nz * (rr - d);
  const vn = choc(b, nx, ny, nz, e, 0.2);
  if (vn > 0.5) ev?.('poteau', vn);
}

/** Un panneau (ou le filet au-dessus) perpendiculaire à l'axe x ou z, à la distance lim du centre. */
function mur(b, axe, lim, ev) {
  const p = b.p, q = axe === 'x' ? p.x : p.z;
  if (Math.abs(q) <= lim) return;
  const s = Math.sign(q);
  if (axe === 'x') p.x = s * lim; else p.z = s * lim;
  const panneau = p.y < (b.ouvert || TERRAIN.panneau);
  const vn = Math.abs(axe === 'x' ? b.v.x : b.v.z);
  const e = panneau ? Math.max(B.panneauMin, B.panneauE - B.panneauPente * vn) : B.filetE;
  if (axe === 'x') choc(b, -s, 0, 0, e, panneau ? B.panneauT : 0); else choc(b, 0, 0, -s, e, panneau ? B.panneauT : 0);
  if (!panneau) {
    // le filet : la balle glisse le long, amortie
    if (axe === 'x') b.v.z *= 1 - B.filetT * 0.5; else b.v.x *= 1 - B.filetT * 0.5;
    b.v.y *= 0.7;
  }
  if (vn > 1) ev?.(panneau ? 'panneau' : 'filet', vn);
}

// ── (bola-app#32, lot C) la poche du filet ──
// Vu de côté (d = profondeur derrière la ligne, y = hauteur), le filet suit le cadre des tubes : le toit, de la barre
// (0 ; BUT_H) au coin BUT_COIN, et le fond, du coin au sol à BUT_P. Les normales sortantes (vers l'extérieur du but) :
const plan = (d0, y0, d1, y1) => { const dd = d1 - d0, dy = y1 - y0, l = hypot(dd, dy); return { d0, y0, nd: -dy / l, ny: dd / l }; };
export let TOIT_FILET, FOND_FILET;
suivreTerrain(() => { TOIT_FILET = plan(0, BUT_H, BUT_COIN[0], BUT_COIN[1]); FOND_FILET = plan(BUT_COIN[0], BUT_COIN[1], BUT_P, 0); });

/**
 * Un pan du filet (normale sortante n, dans le repère du jeu) dans lequel la balle s'enfonce de pen (m) : il cède comme
 * un ressort amorti au-delà du critique (pas de rebond), sans dépasser max ; la maille agrippe la balle (sa vitesse le
 * long du filet et sa rotation meurent). Le premier contact est signalé (ev 'filet'). Vitesse normale implicite : stable
 * au pas du sous-pas h.
 */
function toile(b, nx, ny, nz, pen, max, h, ev) {
  if (pen <= 0) return;
  const p = b.p, v = b.v, w = b.w, P = B.poche;
  let vn = v.x * nx + v.y * ny + v.z * nz;
  if (pen - vn * h <= 0 && vn > 1) ev?.('filet', vn);
  if (pen > max) {
    const k = pen - max;
    p.x -= nx * k; p.y -= ny * k; p.z -= nz * k;
    if (vn > 0) { v.x -= nx * vn; v.y -= ny * vn; v.z -= nz * vn; vn = 0; }
    pen = max;
  }
  const c = 2 * P.zeta * P.w;
  const vn2 = (vn - P.w * P.w * pen * h) / (1 + c * h);
  const f = 1 / (1 + P.frot * h);
  const tx = v.x - nx * vn, ty = v.y - ny * vn, tz = v.z - nz * vn;
  v.x = nx * vn2 + tx * f; v.y = ny * vn2 + ty * f; v.z = nz * vn2 + tz * f;
  const kr = exp(-P.rotation * h);
  w.x *= kr; w.y *= kr; w.z *= kr;
}

/**
 * La balle dans le but s (entrée par devant) : les poteaux et la barre (elle peut encore les toucher), puis les côtés,
 * le toit et le fond de la poche ; le filet, tenu aux poteaux et à la barre, n'y cède pas (il cède de plus en plus
 * jusqu'à 30 cm derrière la ligne) ; jamais au-delà de poche.mur.
 */
function poche(b, s, ev, h) {
  const p = b.p, P = B.poche, zl = s * LB;
  for (const sx of COTES) cylindre(b, sx * BUT_DL, 0, zl, 0, 1, 0, 0, BUT_H, B.poteauR, B.poteauE, ev);
  cylindre(b, 0, BUT_H, zl, 1, 0, 0, -BUT_DL, BUT_DL, B.poteauR, B.poteauE, ev);
  const d = (p.z - zl) * s, cede = Math.min(1, Math.max(0, d / 0.3));
  for (const sx of COTES) toile(b, sx, 0, 0, sx * p.x - (BUT_DL - R), P.cote * cede, h, ev);
  toile(b, 0, TOIT_FILET.ny, s * TOIT_FILET.nd, d * TOIT_FILET.nd + (p.y - TOIT_FILET.y0) * TOIT_FILET.ny + R, P.toit * cede, h, ev);
  const d2 = (p.z - s * LB) * s;
  toile(b, 0, FOND_FILET.ny, s * FOND_FILET.nd, (d2 - FOND_FILET.d0) * FOND_FILET.nd + (p.y - FOND_FILET.y0) * FOND_FILET.ny + R, P.fond, h, ev);
  if ((p.z - s * LB) * s > P.mur) { p.z = s * (LB + P.mur); if (b.v.z * s > 0) b.v.z = 0; }
}

/** Le but où la balle est entrée : posé quand son centre passe la ligne entre les poteaux, sous la barre ; oublié dès
 *  qu'elle est ressortie (de tout son rayon devant la ligne) ou posée ailleurs. */
function majFilet(b) {
  const p = b.p;
  if (b.filet != null) { if ((p.z - b.filet * LB) * b.filet < -R) b.filet = null; return; }
  for (const s of COTES) {
    const d = (p.z - s * LB) * s;
    if (d > 0 && d < BUT_P && Math.abs(p.x) < BUT_DL && p.y < BUT_H) { b.filet = s; return; }
  }
}

/**
 * (15/12) En plein air, une barrière de b.ouvert m de haut, à la place d'un panneau : une balle plus haute passe
 * par-dessus et devient dehors ; plus basse, elle rebondit comme sur un panneau.
 */
function barriere(b, axe, lim, ev) {
  const q = axe === 'x' ? b.p.x : b.p.z;
  if (Math.abs(q) <= lim) return;
  if (b.p.y >= b.ouvert) { b.dehors = true; return; }
  mur(b, axe, lim, ev);
}

/**
 * (15/12) La balle dehors, dans l'herbe autour du city : la barrière, vue de l'extérieur (elle ne rentre que par-dessus),
 * puis la limite du décor, BARRIERE.loin m plus loin, où elle meurt. Revenue au-dessus du terrain : elle n'est plus dehors.
 */
function pasDehors(b, ev) {
  const p = b.p, v = b.v, ax = Math.abs(p.x), az = Math.abs(p.z);
  if (ax < BX - R && az < BZ - R) { b.dehors = false; return; }
  if (p.y < b.ouvert) {
    const ex = ax - (BX + R), ez = az - (BZ + R);
    if (ex < 0 && ez < 0) {
      // dans l'épaisseur de la barrière : repoussée par la face la plus proche, vers l'extérieur
      if (ex > ez) { const s = Math.sign(p.x) || 1; p.x = s * (BX + R); if (v.x * s < 0) { const vn = -v.x * s; choc(b, s, 0, 0, Math.max(B.panneauMin, B.panneauE - B.panneauPente * vn), B.panneauT); if (vn > 1) ev?.('panneau', vn); } }
      else { const s = Math.sign(p.z) || 1; p.z = s * (BZ + R); if (v.z * s < 0) { const vn = -v.z * s; choc(b, 0, 0, s, Math.max(B.panneauMin, B.panneauE - B.panneauPente * vn), B.panneauT); if (vn > 1) ev?.('panneau', vn); } }
    }
  }
  const loin = b.loin ?? BARRIERE.loin, LX = BX + loin, LZ = BZ + loin;
  if (ax > LX) { const s = Math.sign(p.x); p.x = s * LX; if (v.x * s > 0) v.x *= -0.15; v.z *= 0.5; }
  if (az > LZ) { const s = Math.sign(p.z); p.z = s * LZ; if (v.z * s > 0) v.z *= -0.15; v.x *= 0.5; }
}

/** Les murs et les buts, après un sous-pas (de h s). ev(type, force) signale les chocs (panneau, filet, poteau). */
function bords(b, ev, h = PAS) {
  const p = b.p;
  majFilet(b);
  // panneaux de côté et du fond (au-dessus : le filet, puis le toit) ; (lot C) dans la poche d'un but, c'est le filet
  // qui la tient, bien avant le panneau du fond
  if (b.dehors) pasDehors(b, ev);
  else if (b.ouvert) { barriere(b, 'x', BX - R, ev); if (b.filet == null) barriere(b, 'z', BZ - R, ev); }
  else {
    mur(b, 'x', BX - R, ev);
    if (b.filet == null) mur(b, 'z', BZ - R, ev);
  }
  if (p.y > HAUT_FILET + 8) { p.y = HAUT_FILET + 8; if (b.v.y > 0) b.v.y = -b.v.y * 0.2; }
  // les deux buts
  for (const s of COTES) {
    if (b.filet === s) { poche(b, s, ev, h); continue; }
    const zl = s * LB;
    const dz = (p.z - zl) * s; // > 0 : derrière la ligne
    if (dz > -0.4 && dz < BUT_P + 0.4 && Math.abs(p.x) < BUT_DL + 0.4 && p.y < BUT_H + 0.4) {
      // poteaux (verticaux) et barre (horizontale), sur la ligne
      for (const sx of COTES) cylindre(b, sx * BUT_DL, 0, zl, 0, 1, 0, 0, BUT_H, B.poteauR, B.poteauE, ev);
      cylindre(b, 0, BUT_H, zl, 1, 0, 0, -BUT_DL, BUT_DL, B.poteauR, B.poteauE, ev);
      // les filets : le fond, les côtés, le toit ; fermés des deux côtés (on n'entre que par devant)
      const dedans = Math.abs(p.x) < BUT_DL && p.y < BUT_H;
      if (dz > 0 && dz < BUT_P + R) {
        for (const sx of COTES) {
          const ox = (p.x - sx * BUT_DL) * sx; // > 0 : dehors, de ce côté
          if (Math.abs(ox) < R && p.y < BUT_H) {
            p.x = sx * BUT_DL + Math.sign(ox || -1) * R * sx;
            const vn = choc(b, Math.sign(ox || -1) * sx, 0, 0, B.filetBut, 0.3);
            if (vn > 1) ev?.('filet', vn); // (bola-app#26, lot 4 : la vue seulement, le filet qui bouge et le son)
          }
        }
        if (Math.abs(p.x) < BUT_DL && Math.abs(p.y - BUT_H) < R) {
          const dessus = p.y > BUT_H;
          p.y = BUT_H + (dessus ? R : -R);
          const vn = choc(b, 0, dessus ? 1 : -1, 0, B.filetBut, 0.3);
          if (vn > 1) ev?.('filet', vn);
        }
      }
      if (dedans && dz > BUT_P - R && dz < BUT_P + R) {
        const derriere = dz > BUT_P;
        p.z = zl + s * (BUT_P + (derriere ? R : -R));
        const vn = choc(b, 0, 0, derriere ? s : -s, B.filetBut, 0.3);
        if (vn > 1) ev?.('filet', vn);
      }
    }
  }
}

/**
 * Un pas de ballon libre (dt = PAS). ev(type, force) : les chocs. Ne fait rien si le ballon est gardé.
 * Renvoie l'équipe qui marque (0 ou 1) si le ballon vient d'entrer dans un but, sinon -1.
 */
export function pasBalle(b, ev, dt = PAS) {
  if (b.garde != null) return -1;
  const p = b.p, v = b.v, w = b.w;
  air(b, dt);
  const auSol = p.y <= R + 1e-4 && v.y <= B.finRebond && v.y >= -B.finRebond;
  if (!auSol) {
    v.y -= G * dt;
    const k = exp(-dt / B.tauRotation);
    w.x *= k; w.y *= k; w.z *= k;
  } else {
    p.y = R; v.y = 0;
    // vitesse du point de contact (r = (0, −R, 0)) : v + ω × r = (v.x + R ω_z, 0, v.z − R ω_x)
    const cx = v.x + R * w.z, cz = v.z - R * w.x, c = hypot(cx, cz);
    if (c > 0.05) {
      // glissement : le frottement tend vers le roulement (la vitesse de contact baisse de (1 + mR²/I) × Δv)
      const dv = Math.min(B.muGlisse * G * dt, c / (1 + KI));
      const tx = (-cx / c) * dv, tz = (-cz / c) * dv;
      v.x += tx; v.z += tz;
      const f = KI / R; // Δω = (r × Δv) m / I, r = (0, −R, 0)
      w.x += -tz * f; w.z += tx * f;
    } else {
      w.z = -v.x / R; w.x = v.z / R;
    }
    // résistance au roulement, et la rotation sur place qui meurt
    const s = hypot(v.x, v.z);
    if (s > 0) {
      const ns = Math.max(0, s - B.muRoule * G * dt);
      v.x *= ns / s; v.z *= ns / s;
      if (c <= 0.05) { w.z = -v.x / R; w.x = v.z / R; }
    }
    w.y *= exp(-dt / 0.8);
  }
  // le déplacement, en sous-pas de 5 cm au plus
  const d = hypot(v.x, v.y, v.z) * dt;
  const n = Math.min(8, Math.max(1, Math.ceil(d / 0.05)));
  const zAvant = p.z;
  for (let i = 0; i < n; i++) {
    p.x += (v.x * dt) / n; p.y += (v.y * dt) / n; p.z += (v.z * dt) / n;
    if (p.y < R) {
      p.y = R;
      if (v.y < -B.finRebond) {
        const e = Math.max(B.enMin, B.enBase - B.enPente * -v.y);
        const vn = choc(b, 0, 1, 0, e, B.mu);
        if (vn > 2) ev?.('rebond', vn);
      } else if (v.y < 0) v.y = 0;
    }
    bords(b, ev, dt / n);
  }
  b.sol = p.y <= R + 1e-3 && Math.abs(v.y) < 1e-6;
  // le but : le ballon entier derrière la ligne, entre les poteaux, sous la barre (lot C : ou entré par devant dans ce
  // but, s'il a déjà enfoncé un côté ou le toit de la poche en passant la ligne)
  for (const s of COTES) {
    const lim = s * (LB + R);
    if ((p.z - lim) * s > 0 && (zAvant - lim) * s <= 0 && ((Math.abs(p.x) < BUT_DL && p.y < BUT_H) || b.filet === s)) return s < 0 ? 0 : 1;
  }
  return -1;
}

/** Anti-blocage : un ballon arrêté dans un coin, ou sur le toit d'un but, plus de 1,5 s est relancé vers le terrain. */
export function antiBlocage(b, dt = PAS) {
  const s = hypot(b.v.x, b.v.z);
  const coin = (Math.abs(b.p.x) > BX - 0.7 && Math.abs(b.p.z) > BZ - 0.7);
  // (ou posé sur le toit d'un but : il roule vers le terrain et retombe devant la barre)
  // (lot C : pas une balle dans la poche d'un but, sous le toit du filet)
  const toit = b.filet == null && Math.abs(b.p.z) > LB && Math.abs(b.p.x) < BUT_DL + 0.3 && b.p.y > BUT_H - 0.05;
  if (b.garde == null && !b.dehors && (coin || toit) && s < 0.3) b.coinT += dt; else b.coinT = 0;
  if (b.coinT > 1.5) {
    b.coinT = 0;
    if (toit) { b.v.x = Math.sign(b.p.x || 1) * 2.2; b.v.z = -Math.sign(b.p.z) * 0.4; return true; } // (correctifs #26 : elle roule sur le côté du toit ; poussée vers le terrain, elle butait sur la barre et revenait)
    const L = hypot(b.p.x, b.p.z) || 1;
    b.v.x = (-b.p.x / L) * 2.2; b.v.z = (-b.p.z / L) * 2.2;
    return true;
  }
  return false;
}

const prediction = creerBalle();
/**
 * La trajectoire prédite (sans hasard, avec la même physique) jusqu'à ce que test(b, t) soit vrai, ou tMax secondes.
 * Renvoie { t, p: {x, y, z}, v } au moment où test devient vrai, ou null.
 */
export function predire(b, test, tMax = 2.5) {
  const q = copierBalle(b, prediction);
  q.garde = null;
  for (let t = 0; t <= tMax; t += PAS) {
    pasBalle(q, null);
    if (test(q, t + PAS)) return { t: t + PAS, p: { ...q.p }, v: { ...q.v } };
  }
  return null;
}

/**
 * (22/12, « quand la balle, elle retombe surtout, on voit pas où elle va arriver ») Où et quand un ballon en l'air retombe :
 * { t (s), x, z, sommet (m, le plus haut d'ici là) }, ou null s'il est tenu, au sol, ou s'il ne retombe pas avant tMax. C'est
 * la physique du jeu qui le dit (traînée, effet, barrières, poteaux) : l'anneau que la vue pose au sol tombe juste.
 */
export function pointChute(b, tMax = 3.2) {
  if (b.garde != null || (b.p.y <= R + 0.02 && b.v.y < 0.5)) return null;
  const q = copierBalle(b, prediction);
  let sommet = q.p.y;
  for (let t = PAS; t <= tMax; t += PAS) {
    const vy = q.v.y;
    pasBalle(q, null);
    if (q.p.y > sommet) sommet = q.p.y;
    if (vy < 0 && q.p.y < R + 0.12 && (q.v.y >= 0 || q.p.y <= R + 1e-4)) return { t, x: q.p.x, z: q.p.z, sommet };
  }
  return null;
}

/** Un pas de vol libre : l'air et la pesanteur, ni sol, ni murs (une balle de jongle, en pleine rue). */
export function voler(b, dt = PAS) {
  air(b, dt);
  b.v.y -= G * dt;
  const k = exp(-dt / B.tauRotation); b.w.x *= k; b.w.y *= k; b.w.z *= k;
  b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
  b.sol = false;
}

/**
 * (22/12) La vitesse à donner au ballon b, là où il est et avec l'effet qu'il a, pour qu'il soit en (x, y, z) dans vol secondes :
 * la parabole, puis trois essais dans le vrai air. Écrite dans b.v. L'erreur qui reste est de l'ordre du millimètre.
 */
export function viser(b, x, y, z, vol) {
  const n = Math.max(1, Math.round(vol / PAS)), T = n * PAS;
  let vx = (x - b.p.x) / T, vy = (y - b.p.y) / T + (G * T) / 2, vz = (z - b.p.z) / T;
  for (let essai = 0; essai < 3; essai++) {
    const q = copierBalle(b, prediction); q.v.x = vx; q.v.y = vy; q.v.z = vz;
    for (let i = 0; i < n; i++) voler(q);
    vx += (x - q.p.x) / T; vy += (y - q.p.y) / T; vz += (z - q.p.z) / T;
  }
  b.v.x = vx; b.v.y = vy; b.v.z = vz; b.sol = false;
  return b;
}

/** La position du ballon dans t secondes (prédiction complète). */
export function positionDans(b, t) {
  const q = copierBalle(b, prediction);
  q.garde = null;
  for (let s = 0; s < t; s += PAS) pasBalle(q, null);
  return { x: q.p.x, y: q.p.y, z: q.p.z };
}
