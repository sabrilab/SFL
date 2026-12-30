// Quelle frappe bat ce gardien-là, à cet instant (24/12, au soir ; « que les tirs soient mieux gérables et plus satisfaisants »).
// Un humain qui frappe choisit quand, avec quelle force et de quel côté ; le geste, c'est le jeu qui le choisit (gestes.js, frappeAuto). Il
// le choisissait à la distance : de côté, au-delà de sept mètres, l'enroulée, toujours. Seul face au gardien, elle partait à 14-17 m/s et
// il l'arrêtait neuf fois sur dix, quand une frappe à ras de terre au même endroit entrait trois fois sur quatre ; il y avait des
// distances d'où l'on ratait toujours ; et le piqué partait à 80 km/h : jamais un but en cinq cents essais.
//
// Ici, le jeu regarde le gardien. Pour chaque geste possible, vers le coin voulu (ou les deux), il calcule où la balle passera de lui, quand, et
// à quelle hauteur, et en tire ses chances d'entrer (chances) :
//   · elle passe avant qu'il ait bougé (moins de 0,14 s de vol jusqu'à lui) : il ne couvre que sa largeur, 35 cm au sol, le double à hauteur de ses bras ;
//   · ensuite il plonge, et il couvre un peu plus d'un mètre, vingt centimètres de moins dans la lucarne ;
//   · collé à elle, il la contre : il faut la passer par-dessus lui, c'est le piqué (tracerPique) ;
//   · et plus elle part de loin et fort, moins elle est précise ; l'intérieur du pied l'est deux fois plus.
// À chances égales il préfère le beau geste : l'enroulée de côté vers le second poteau.
// (30/12) Un adversaire sur lui, le but tout près : le pointu entre en jeu (POINTU).
//
// Ces mesures viennent de 8 000 frappes tirées au hasard, seul face à lui. De loin, ce qui rentre, c'est la lucarne, et l'enroulée qui revient de
// l'extérieur du poteau (gestes.js, lancer). Vérifié sur 364 situations prises dans de vrais matchs, défenseurs compris, rejouées quarante fois : la
// frappe prise au hasard y marque 15 fois sur 100 ; celle que ce calcul choisit, 25. Un modèle appris sur ces situations (le défenseur, l'angle,
// la distance) ne fait pas mieux.
//
// Mesuré, seul face au gardien d'aujourd'hui, qui s'étale de tout près et saute sur un piqué (niveau 1, de face et à 20°) : d'un simple appui sans viser,
// 71 à 78 % de buts à 5,5 et 7 m, 45 à 56 % à 8,5 m, 30 % à 10 m, 35 % à 12 m ; en choisissant son côté au stick, 54 à 73 % à 10 m ; en tenant quatre
// dixièmes de seconde de plus, 90 % à 8,5 m et 57 % à 12 m, mais 15 % de tout près : il est déjà sur elle. En plein match, le geste compte bien
// moins que l'endroit et le défenseur : un tir sur quatre entre, comme avant.
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { BALLON, BUT_DL, CORPS, G, JEU, butDe } from './constantes.js';
import { exp, hypot } from './maths.js';

const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const R = BALLON.R, DEG = Math.PI / 180;

export const CHOIX = {
  avance: 0.25, porte: 0.85, sort: 0.7,         // du choix au contact (s) ; la balle conduite suit le porteur, à tant de sa vitesse ; le gardien, à tant de la sienne
  couvre: [0.34, 0.72], bouge: [0.136, 0.09],  // ce qu'il couvre d'une balle au sol sans bouger, et de plus quand il plonge (m) ; à partir de quel vol, et en combien (s)
  debout: [0.3, 0.9, 0.45], plonge: [0.01, 1.06, 0.25, 0.2], // sans bouger, ses bras couvrent de plus en plus haut : à partir de tant (m), sur tant, jusqu'à tant ; plongé : un peu plus dès qu'elle décolle, et au-dessus de tant (m), sur tant, tant de moins
  colle: 0.045, net: [0.1, 0.32],             // s : collé à elle ; la netteté du tout (m), et ce qu'y met l'erreur du tir
  barre: [1.9, 0.07],                          // visée à cette hauteur, une sur deux passe au-dessus (m) ; la netteté, en part de l'erreur du tir
  gene: [0.25, 0.4, 0.7],                       // un défenseur sur sa route : à moins de tant (m), sur tant, elle perd tant de ses chances
  place: 2.2,                                   // l'enroulée prend un appui de plus : le gardien à moins de tant du ballon au moment de frapper (m), il le lui prend dans les pieds
  beau: 0.07, biais: 12,                        // l'enroulée vers le second poteau : ce qu'on lui donne de plus, à partir de tant de degrés
  traine: 0.0067,                               // ce que l'air lui prend, par mètre
};

/** Le gardien d'en face, ou null. */
export const gardienDe = (m, e) => m.joueurs.find((o) => o.gardien && !o.absent && o.e !== e) ?? null;

/** Un humain a tenu la touche, la balle en jeu : c'est sa jauge qui donne la force. */
export const tenueEnJeu = (m, spec) => !!(spec.humain && spec.charge && !spec.bref && !m.arret);
/**
 * À quelle vitesse part une frappe de ce genre (m/s) ; p : la puissance, 0 à 1. arret : la balle est posée (le coup franc, réglé à part) ; tenue :
 * la jauge d'un humain, la balle en jeu. Elle partait de rien : tenue un quart de seconde, la frappe était plus molle que d'un simple appui, et le
 * gardien l'attendait ; elle part maintenant du tiers de la force, et tenir plus longtemps, c'est toujours frapper plus fort.
 */
export function vitesseTir(type, p, arret, tenue) {
  const V = type === 'finesse' ? (arret ? JEU.finesseV0 : JEU.finesseJeu) : type === 'exterieur' ? JEU.exterieurV0 : JEU.frappeV0;
  return V[0] + V[1] * (tenue ? JEU.jaugeTir + (1 - JEU.jaugeTir) * p : p);
}
/** Ce qu'une frappe à ras de terre prend de plus, plus sèche (m/s). */
export const RAS = 2.5;
/**
 * (30/12, lot 52) Le pointu : la frappe du futsal, un coup sec du bout du pied, sans armer la jambe. avance : du choix au contact (s) ; il se choisit serré de près :
 * un adversaire à moins de pres (m), le but à moins de loin (m) ; plus : ce qu'on lui donne en plus. Il part 5 centièmes de seconde avant la frappe à ras de terre,
 * 9 avant la frappe tendue. Mesuré sur 320 situations tirées au hasard, un adversaire à portée de jambe : 102 buts, 82 quand le jeu n'avait pas ce geste.
 */
export const POINTU = { avance: 0.2, pres: 1.4, loin: 8.5, plus: 0.05 };

/** De combien une frappe s'écarte de là où elle est visée (rad, un écart type). */
const dispersion = (j, type, p) => (0.6 + 5 * p * p + 3 * (hypot(j.v.x, j.v.z) / CORPS.vSprint)) * DEG * (type === 'finesse' ? 0.5 : 1);

/** Les chances d'entrer (0 à 1) de la frappe de ce genre, à v m/s et p de puissance, de j vers (x, y) sur la ligne de but, le gardien k où il est (ou null). */
export function chances(m, j, k, type, v, y, p, x, pointu = false) {
  const C = CHOIX, avance = pointu ? POINTU.avance : C.avance, b = m.balle, zb = butDe(1 - j.e), porte = b.possesseur === j.i, vx = porte ? j.v.x * C.porte : b.v.x, vz = porte ? j.v.z * C.porte : b.v.z;
  const bx = b.p.x + vx * avance, bz = b.p.z + vz * avance, dx = x - bx, dz = zb - bz, D = hypot(dx, dz) || 1, ux = dx / D, uz = dz / D;
  const tb = D / (v * (1 - C.traine * D)), y0 = Math.max(R, b.p.y), vy = (y - y0 + 0.5 * G * tb * tb) / tb;
  // (l'enroulée passe au large avant de revenir : elle s'écarte de lui d'autant)
  const courbe = type === 'finesse' ? (0.053 * Math.min(0.75, (0.7 * R * 2 * (45 + 25 * p)) / v) * v * v * tb * tb) / 8 : 0, large = (s) => 4 * courbe * (s / D) * (1 - s / D);
  // cadrée ?
  const sig = dispersion(j, type, p) * (1 - JEU.aideHumain.tir * (j.aide ?? 0)) * j.k.visee, sx = Math.max(0.03, (sig * D * D) / Math.max(0.5, Math.abs(dz)));
  let P = 1 / ((1 + exp((Math.abs(x) - (BUT_DL - R - BALLON.poteauR)) / (0.6 * sx))) * (1 + exp((y - C.barre[0]) / (C.barre[1] * sig * D))));
  if (k) {
    const f = avance * C.sort, rx = k.p.x + k.v.x * f - bx, rz = k.p.z + k.v.z * f - bz, a = rx * ux + rz * uz;
    if (a > 0.05) {
      const t = a / (v * (1 - C.traine * a)), L = Math.abs(rx * uz - rz * ux) + large(a), Y = Math.max(R, y0 + vy * t - 0.5 * G * t * t);
      const T = lisse((t - C.bouge[0]) / C.bouge[1]);
      const l0 = t < C.colle ? 1 : C.couvre[0] + C.couvre[1] * T + (1 - T) * C.debout[2] * lisse((Y - C.debout[0]) / C.debout[1]) + T * (C.plonge[0] * lisse((Y - 0.3) / 0.15) - C.plonge[3] * lisse((Y - C.plonge[1]) / C.plonge[2]));
      const net = Math.sqrt(C.net[0] * C.net[0] + C.net[1] * sig * sig * a * a);
      P *= 1 / (1 + exp(((k.mode === 'sol' ? (Y < 0.5 ? 0.9 : 0.2) : l0) - L) / net));
    }
  }
  // un défenseur sur sa route
  for (const o of m.joueurs) {
    if (o.absent || o.e === j.e || o.gardien || o.mode === 'sol') continue;
    const rx = o.p.x + o.v.x * avance - bx, rz = o.p.z + o.v.z * avance - bz, a = rx * ux + rz * uz; if (a < 0.35 || a > D) continue;
    const t = a / v; if (y0 + vy * t - 0.5 * G * t * t > 1.75) continue;
    P *= 1 - C.gene[2] * (1 - lisse((Math.abs(rx * uz - rz * ux) + large(a) - C.gene[0]) / C.gene[1]));
  }
  return P;
}

// ── le piqué ──
/**
 * haut : jusqu'où vont ses mains, pris de court, et au plus haut (m) ; monte : ce qu'elles montent ensuite (m/s), une fois la balle lue (lit, s) ;
 * passe : la balle au-dessus d'elles (m) ; pente : la plus raide (tangente) ; ligne : sa hauteur à la ligne de but (m) ; recul : le dernier point
 * où il peut la prendre, à tant de la ligne (m). Et quand le jeu le choisit : de, le gardien à tant de la balle (m) ; libre : la place de
 * retomber derrière lui (m) ; chances : ce qu'il vaut alors.
 */
export const PIQUE = { haut: [1.5, 2.3], monte: 3.4, lit: 0.2, passe: 0.27, pente: 2.2, ligne: 0.85, recul: 0.7, de: [0.35, 2.3], libre: 1.9, chances: 0.62, v: 8 };
/**
 * Par-dessus le gardien k, et sous la barre : à quelle vitesse la balle part à plat et monte, out.vh et out.vy (m/s). ux, uz : sa direction ;
 * D : jusqu'à la ligne (m) ; y : sa hauteur là-bas. Le calcul à la main, puis l'intégrateur du jeu (essai, predire), qui a le dernier mot.
 */
export function tracerPique(b, ux, uz, D, k, y, essai, predire, out = {}) {
  const P = PIQUE, y0 = Math.max(R, b.p.y), d0 = k ? (k.p.x - b.p.x) * ux + (k.p.z - b.p.z) * uz : -1, w = k ? Math.min(0, k.v.x * ux + k.v.z * uz) : 0;
  const passe = d0 > 0.35;
  let vh = 5, vy = 6.5, e1 = 0, e2 = 0, d = 0, H = 0;
  for (let n = 0; n < 4; n++) {
    for (let i = 0; i < 8; i++) {
      const h2 = y - y0 + e2;
      if (passe) {
        const t = d0 / Math.max(1, vh - w); d = Math.min(vh * t, D - P.recul); H = Math.min(P.haut[1], P.haut[0] + P.monte * Math.max(0, t - P.lit)) + P.passe;
        const h1 = H - y0 + e1, a = Math.min(P.pente, ((h1 * D) / d - (h2 * d) / D) / (D - d)), c = Math.max(0.02, (a * D - h2) / (D * D));
        vh += 0.7 * (Math.sqrt(G / (2 * c)) - vh); vy = a * vh;
      } else { const c = Math.max(0.02, (D - h2) / (D * D)); vh = Math.sqrt(G / (2 * c)); vy = vh; }
    }
    // (l'air la freine, son effet la porte)
    let y1 = null; const q = essai(b, ux * vh, vy, uz * vh, { x: -uz * 20, y: 0, z: ux * 20 }), loin = (o) => (o.p.x - b.p.x) * ux + (o.p.z - b.p.z) * uz;
    const r = predire(q, (o) => { const s = loin(o); if (passe && y1 == null && s >= d) y1 = o.p.y; return s >= D || (o.v.y < 0 && o.p.y < 0.13); }, 2.6);
    if (y1 != null) e1 += 0.8 * (H - y1);
    if (r) { const s = loin(r); e2 += 0.8 * (y - (s >= D - 0.05 ? r.p.y : -(D - s))); }
  }
  out.vh = vh; out.vy = vy;
  return out;
}

/** Les chances du piqué vers x : le gardien sur lui, sorti de son but, et la place de retomber derrière lui ; personne d'autre sur sa route, ni contre lui. */
function chancesPique(m, j, k, x) {
  const C = CHOIX, b = m.balle, zb = butDe(1 - j.e), bx = b.p.x + j.v.x * C.porte * C.avance, bz = b.p.z + j.v.z * C.porte * C.avance, f = C.avance * C.sort;
  const kx = k.p.x + k.v.x * f, kz = k.p.z + k.v.z * f, dx = x - bx, dz = zb - bz, D = hypot(dx, dz) || 1, ux = dx / D, uz = dz / D, a = (kx - bx) * ux + (kz - bz) * uz, L = Math.abs((kx - bx) * uz - (kz - bz) * ux);
  if (D < 2.6 || D > 9 || Math.abs(dz) < 0.72 * D || a < PIQUE.de[0] || a > PIQUE.de[1] || L > 0.75 || D - a < PIQUE.libre) return 0;
  for (const o of m.joueurs) {
    if (o.absent || o.e === j.e || o === k || o.mode === 'sol') continue;
    const rx = o.p.x + o.v.x * C.avance - bx, rz = o.p.z + o.v.z * C.avance - bz, s = rx * ux + rz * uz;
    if (hypot(rx, rz) < 1 || (s > 0.2 && s < D && Math.abs(rx * uz - rz * ux) < 0.6)) return 0;
  }
  return PIQUE.chances;
}

/** À combien du ballon sera le gardien au moment de frapper (m). */
function placeLibre(m, j, k) {
  if (!k) return 99;
  const C = CHOIX, b = m.balle, f = C.avance * C.sort;
  return hypot(k.p.x + k.v.x * f - b.p.x - j.v.x * C.porte * C.avance, k.p.z + k.v.z * f - b.p.z - j.v.z * C.porte * C.avance);
}

/** (30/12, lot 52) À combien est l'adversaire de champ le plus proche (m). */
export function serre(m, j) {
  let d = 9;
  for (const o of m.joueurs) if (o.e !== j.e && !o.absent && !o.gardien && o.mode !== 'sol') d = Math.min(d, hypot(o.p.x - j.p.x, o.p.z - j.p.z));
  return d;
}

const G0 = { nom: null, x: 0, y: null, p: 0, P: 0 };
/** Garde ce geste s'il vaut mieux que les autres. nom : la commande ; q : la puissance ; y : la hauteur visée à la ligne ; plus : ce qu'on lui donne en plus. */
function essayer(m, j, k, nom, type, q, tenue, y, x, plus = 0) {
  const pointu = nom === 'pointu', v = (vitesseTir(type, q, !!m.arret, tenue && !m.arret) + (nom === 'ras' ? RAS : 0)) * j.k.frappe, P = chances(m, j, k, type, v, y, q, x, pointu) + plus;
  if (P > G0.P) { G0.P = P; G0.nom = nom; G0.x = x; G0.y = y; G0.p = q; }
}
/**
 * Le geste et le coin. cote : −1 ou 1, le côté voulu ; 0 : le jeu choisit ; X : le coin, à tant de l'axe ; vise : le point visé du doigt, sinon null.
 * p : la jauge de l'humain, ou null (un appui bref : la puissance juste de chaque geste). deja : l'élan est pris, le geste ne change plus.
 * Rend { nom ('ras', 'finesse', 'frappe', 'pique', 'pointu' ; null : aucun), x, y (à la ligne ; null : au geste de la donner), p (la puissance), P (ses chances) }.
 */
export function choisirFrappe(m, j, p, cote, X, vise = null, deja = null) {
  const C = CHOIX, k = gardienDe(m, j.e), b = m.balle, tenue = p != null;
  // (trop chargée, elle part en force et passe au-dessus, quel que soit l'élan pris : aucun geste ne rattrape la jauge)
  const trop = tenue && p > JEU.aideHumain.tropCharge, peut = (nom) => (trop ? nom === 'frappe' : !deja || deja === nom);
  G0.nom = null; G0.P = -1;
  const biais = Math.abs(b.p.x) / Math.max(0.5, Math.abs(butDe(1 - j.e) - b.p.z)) > C.biais * DEG;
  // (30/12, lot 52) serré de près et pas loin du but : le pointu, comme au futsal, la jambe à peine armée
  const presse = peut('pointu') && !m.arret && (deja || (hypot(b.p.x, butDe(1 - j.e) - b.p.z) < POINTU.loin && serre(m, j) < POINTU.pres));
  for (let c = -1; c <= 1; c += 2) {
    if (vise != null ? c > 0 : cote && c !== cote) continue;
    const x = vise ?? c * X, beau = biais && x * b.p.x < 0 ? C.beau : 0;
    if (peut('ras')) essayer(m, j, k, 'ras', 'frappe', p ?? 0.8, tenue, 0.15, x);
    if (presse) essayer(m, j, k, 'pointu', 'frappe', p ?? 0.8, tenue, 0.15, x, POINTU.plus);
    if (peut('finesse') && (deja || placeLibre(m, j, k) > C.place)) {
      essayer(m, j, k, 'finesse', 'finesse', p ?? 0.6, tenue, 1.3, x, beau);
      essayer(m, j, k, 'finesse', 'finesse', p ?? 0.6, tenue, 0.3, x, beau);
    }
    if (peut('frappe')) {
      // (tendue, à mi-hauteur ; ou en force : tenue, c'est la jauge qui donne sa hauteur, comme dans gestes.js)
      if (!trop && (!tenue || p > 0.2)) essayer(m, j, k, 'frappe', 'frappe', p ?? 0.8, tenue, 0.5, x);
      if (!tenue) essayer(m, j, k, 'frappe', 'frappe', 0.65, tenue, 1.7, x); // (dans la lucarne)
      else if (p > 0.45) essayer(m, j, k, 'frappe', 'frappe', p, tenue, Math.min(2.6, 0.25 + 2.25 * (p - 0.3)), x);
    }
    // (le gardien sur lui, sorti de son but : par-dessus)
    if (k && peut('pique') && b.p.y < 0.45 && k.mode !== 'sol') {
      const P = chancesPique(m, j, k, x * 0.6); if (P > G0.P) { G0.P = P; G0.nom = 'pique'; G0.x = x * 0.6; G0.y = null; G0.p = 0.45; }
    }
  }
  if (trop) G0.y = null; // (sa hauteur, c'est la jauge : gestes.js, lancer)
  return G0;
}
