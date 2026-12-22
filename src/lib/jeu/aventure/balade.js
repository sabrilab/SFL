// La balade (22/12/2026, Sabri et Ilyes, à la voix : « ça sprint, et ça pousse le ballon en même temps pour aller plus vite,
// des fois on peut juste marcher […] prendre le ballon dans sa main […] ou pas avoir de ballon […] Spider-Man, quand il jette
// sa toile […] le même effet avec le ballon : on puisse tirer, le ballon va vers la zone, on est téléporté vers la zone où le
// ballon va, et en fonction de la puissance de la frappe on va plus ou moins loin dans la map »).
//
// Le joueur dans la ville, avec le MÊME moteur que dans les matchs : son corps est celui de sim/corps.js (élan, virages,
// demi-tours), son ballon celui de sim/ballon.js, sa conduite par touches celle de sim/gestes.js. Ce qu'on y change pour les
// matchs arrive ici tout seul. Ce fichier n'ajoute que ce qu'un terrain n'a pas :
//   la ville    les murs, les toits, le saut, la chute d'un toit (solide : geo.js) ;
//   le sprint   il pousse le ballon loin devant et court après ; chaque touche relance sa course, trois touches l'amènent à
//               fond (10,5 m/s, contre 8,4 sans ballon) ;
//   la frappe   tenue, elle se charge et montre où l'on ira ; lâchée, le ballon part en cloche au-dessus des toits et emmène le
//               joueur jusqu'où il tombe (22 m d'un petit coup, 320 m à fond) ; rechargée en l'air et lâchée au rebond, elle
//               enchaîne, et porte plus loin. Le coup de pied est celui des matchs, dessiné à la main (sim/frappes.js) ;
//   l'arrivée   le ballon rebondit devant lui à la hauteur de ce qu'il lui tend, et il le prend comme dans un match : la cuisse,
//               la poitrine ou le pied (sim/aeriens.js), puis il le pose du pied en repartant ;
//   le ballon   au pied, à la main ou rangé.
//
// Pur : ni three, ni DOM (tools/bola27/aventure/banc.ts le joue). Le repère est celui de la métropole (geo.js) ; ox, oz : le
// centre de la ville. Les hauteurs : y, celle des semelles ; la balle compte la sienne au-dessus de ce qui la porte (hb), pour
// que le moteur, qui croit le sol à 0, joue pareil sur un toit.
import { creerCorps, pasCorps, lancerGeste, finirGeste, clamp, enrouler, impactDe, duree } from '../sim/corps.js';
import { amortir, annulerTouche, enPrise, lacherPrise, marquerTouche, noterVeut, pasConduite, pasPrise, pasProgramme, poserPied, preparerPrises, programmer, rouler, suivreChute, vitesseTouche } from '../sim/gestes.js';
import { AIR } from '../sim/aeriens.js';
import { TIRS, capFrappe, choisirTir, recalerTir, tracerTir } from '../sim/frappes.js';
import { annoncer } from '../sim/foulee.js';
import { balleApres, creerBalle, hauteurApres, pasBalle, viser as lancerVers } from '../sim/ballon.js';
import { intentionVide } from '../sim/ia.js';
import { CLIPS } from '../sim/clips.js';
import { BALLON, CORPS, JEU, PAS } from '../sim/constantes.js';

const R = BALLON.R, { hypot, atan2, sin, cos } = Math;
export const MARCHE = 0.25;                 // m : une marche se monte sans s'arrêter, la balle aussi
export const CORPS_R = 0.42;                 // m : la place du corps contre un mur
export const GRAVITE = 15, SAUT = 5.2;       // m/s², m/s : un saut de 0,9 m, plus nerveux qu'un vrai
export const SPRINT = { v: 7.6, vMax: 10.5, sans: 8.4, touche: 0.34, fusee: 9, fuseeT: 0.38 }; // m/s ; ce que donne une touche ; la poussée du départ (m/s², s)
export const JAUGE = 1;                      // s : la frappe à fond
export const PORTEE = [22, 320];             // m : d'un petit coup, à fond
export const VOLEE = [0.3, 0.2];             // s avant et après le rebond : la frappe enchaînée au bon moment
const ATTEND = 0.14;                         // s : lâchée, le temps qu'elle a pour tomber juste dans la foulée ; ensuite, la balle vient au pied
const DECOLLE = 0.1;                         // s : la jambe accompagne la balle, puis il est emmené
const PREND = 0.36;                          // s : une fois posé, le temps de prendre la balle qui retombe devant lui
const COTE = 1.2;                            // rad : de combien de côté il peut l'envoyer en la prenant au vol
const TEND = ['cuisse', 'volee', 'poitrine', 'cuisse', 'leve']; // ce qu'il lui tend, tour à tour
/** Jusqu'où porte une frappe chargée à p (0 à 1) ; parfaite (enchaînée au rebond), un quart de plus. */
export const porteeDe = (p, parfaite = false) => (PORTEE[0] + (PORTEE[1] - PORTEE[0]) * clamp(p, 0, 1) ** 1.5) * (parfaite ? 1.25 : 1);

// ── la cloche : la course du ballon, et du joueur derrière lui ──
/** 0 aux deux bouts, 1 au milieu ; n = 2, une parabole ; plus grand, elle monte et descend plus droit. */
const bosse = (u, n) => 1 - Math.abs(2 * u - 1) ** n;
/**
 * De (x0, y0, z0) à (x1, y1, z1) par-dessus les toits : assez haut pour en passer trois mètres au-dessus, en montant plus droit
 * plutôt que beaucoup plus haut quand un immeuble est juste devant. haut(x, z) : la hauteur des bâtiments.
 */
export function tracer(x0, y0, z0, x1, y1, z1, haut) {
  const d = hypot(x1 - x0, z1 - z0), N = Math.max(10, Math.min(110, Math.ceil(d / 3))), H0 = clamp(4 + d * 0.15, 6, 52);
  let mieux = null;
  for (const n of [2, 2.7, 3.8, 5.5, 8]) {
    let H = H0;
    for (let i = 1; i < N; i++) { const u = i / N, h = haut(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u); if (h > 0) H = Math.max(H, (h + 3 - y0 - (y1 - y0) * u) / bosse(u, n)); }
    if (!mieux || H < mieux.H * 0.82) mieux = { n, H };
    if (H <= H0 + 10) break;
  }
  return { x0, y0, z0, x1, y1, z1, d, n: mieux.n, H: mieux.H };
}
export function surArc(a, u, out) { out.x = a.x0 + (a.x1 - a.x0) * u; out.z = a.z0 + (a.z1 - a.z0) * u; out.y = a.y0 + (a.y1 - a.y0) * u + a.H * bosse(u, a.n); return out; }
/** L'allure du vol : lancé tout de suite, à pleine vitesse au milieu, retenu à l'arrivée (fin : la part de vitesse qui reste). */
const allure = (t, fin) => { t = clamp(t, 0, 1); const a = t * t, b = a * t; return (b - 2 * a + t) * 0.55 + (3 * a - 2 * b) + (b - a) * fin; };

const HUIT = Array.from({ length: 8 }, (_, k) => [cos((k * Math.PI) / 4), sin((k * Math.PI) / 4)]);
const RONDS = [0, 1.5, 3, 5, 7, 9.5, 12, 15, 19, 24, 30, 38, 48, 60];
const MOINS = [1, 0.84, 0.7, 0.57, 0.45, 0.34, 0.25, 0.17], HAUT = 120; // une tour trop haute dans l'axe, ou la mer : on se pose avant (m : la plus haute cloche)

/**
 * solide : { hauteur(x, z), glisser(pos, rayon, y), toit?(x, z), eau?(x, z) }, dans le repère de la ville ; rue(x, z) : la rue la
 * plus proche, { x, z, ux, uz, d } (geo.js rueProche), pour se poser au milieu plutôt que contre un mur. places() : les missions où une
 * frappe peut se poser, [{ id, x, z, px, pz }] (x, z : la mission ; px, pz : où l'on arrive). reduit : pas de vol, on y est.
 */
export function creerBalade(solide, { ox = 0, oz = 0, demi = 1e6, places = () => [], rue = null, reduit = false } = {}) {
  const j = creerCorps(0, 0, 'A'), b = creerBalle(), evts = [], bord = demi - 25;
  const M = { t: 0, balle: b, joueurs: [j], phase: 'jeu', hors: null, arret: null, humains: [true, false], controle: [0, null], aides: [1, 0], passes: [], rng: { touches: { normal: () => 0, u: () => 0.5 } }, ev(type, d) { if (evts.length < 40) evts.push({ type, ...d }); } };
  j.int = intentionVide(); j.aide = 1; j.elan = 0;
  const cmd = { dx: 0, dz: 1, l: 0, sprint: false }, g = { x: 0, z: 0 }, q = { x: 0, y: 0, z: 0 };
  const B = {
    M, j, evts,
    etat: 'libre',                    // libre | arme (la frappe se charge) | tir (la jambe part) | vol
    main: 'pied',                     // pied | main | sans : où est le ballon
    y: 0, vy: 0, auSol: true, air: 0, // les semelles ; air : depuis combien de temps il a quitté le sol
    hb: 0,                            // ce qui porte la balle
    yv: 0,                            // la hauteur qu'on voit : une marche se monte en douceur
    pousse: 0,                        // 0 à 1 : l'élan du grand sprint
    grand: false,                     // en grand sprint, la balle poussée loin devant
    charge: null, vise: null, vol: null, prise: null,
    pret: null,                       // chargée à l'arrêt : le pied qui attend derrière (0 gauche, 1 droit)
    tir: null,                        // lâchée : { c (où l'on va), t0, pied, vite (tout de suite), part (la jambe est partie) }
    recoit: null,                     // il vient de se poser, la balle retombe vers lui : depuis quand
    parfaite: false, chaine: 0, saute: false, poseT: -9, apparaitT: -9,
  };
  const hauteur = (x, z) => solide.hauteur(x - ox, z - oz), vitesse = () => hypot(j.v.x, j.v.z);
  const dansVille = (x, z) => Math.abs(x - ox) < bord - 5 && Math.abs(z - oz) < bord - 5;
  const prec = { x: 0, y: 0, z: 0, cap: 0, bx: 0, by: R, bz: 0 };
  let acc = 0, alpha = 1, loin = 0, tour = 0, tPousse = -9, avantSprint = false, fusee = 0, tampon = null, recus = 0;
  const garder = () => { prec.x = j.p.x; prec.y = B.yv; prec.z = j.p.z; prec.cap = j.cap; prec.bx = b.p.x; prec.by = B.hb + b.p.y; prec.bz = b.p.z; };

  // ── le ballon, à sa place ──
  /** Le ballon au pied, tout de suite (en arrivant, ou quand il s'est perdu derrière un mur). */
  function auPied(d = 0.55, h = 0) {
    b.p.x = j.p.x + sin(j.cap) * d; b.p.z = j.p.z + cos(j.cap) * d; b.p.y = R + h; b.v.x = j.v.x; b.v.z = j.v.z; b.v.y = 0; b.w.x = b.w.y = b.w.z = 0; B.hb = B.y; b.filet = null; b.garde = null;
    g.x = b.p.x - ox; g.z = b.p.z - oz; if (solide.glisser(g, R + 0.03, B.y)) { b.p.x = g.x + ox; b.p.z = g.z + oz; }
    laisser(); b.dernier = 0; b.dernierT = M.t; annulerTouche(M, j); j.tp = null; j.cdT = M.t - 1; j.cdU = null; loin = 0; B.apparaitT = M.t;
  }
  /** Il ne prend plus la balle qui retombe (il la frappe, la ramasse, elle est loin) : elle est à lui, comme en marchant. */
  function laisser() { if (enPrise(j)) { if (j.g.donnees.fait) finirGeste(j); else lacherPrise(M, j); } B.recoit = null; b.possesseur = 0; b.recepteur = null; }
  /** Le suivant : au pied, à la main, rangé. */
  function ballon(vers = { pied: 'main', main: 'sans', sans: 'pied' }[B.main]) {
    if (B.etat !== 'libre' || vers === B.main) return B.main;
    if (vers === 'main') {
      laisser(); B.prise = { t: M.t, x: b.p.x, y: B.hb + b.p.y, z: b.p.z, vient: B.main === 'pied' }; annulerTouche(M, j); j.tp = null;
      // (presque arrêté, il la soulève du pied ; lancé, elle lui monte à la main)
      if (B.main === 'pied' && vitesse() < 1.5 && CLIPS.kickup && !j.g && hypot(b.p.x - j.p.x, b.p.z - j.p.z) < 0.9) lancerGeste(j, 'kickup', { taux: 1.8, type: 'jongle', depuis: Math.max(0, impactDe('kickup') - 0.2) / duree('kickup'), fin: impactDe('kickup') + 0.2, donnees: {} });
      M.ev('prend', {});
    } else if (vers === 'pied') { auPied(0.42, 0.75); M.ev('pose', { v: 1 }); } else { laisser(); M.ev('range', {}); }
    if (B.main === 'pied') { B.grand = false; B.pousse = 0; }
    B.main = vers; return vers;
  }

  // ── où porte la frappe ──
  /** Le rond de rayon r autour de (x, z) est-il dans la rue, sans mur ? */
  const degage = (x, z, r) => { if (!dansVille(x, z) || hauteur(x, z) > 0 || solide.eau?.(x - ox, z - oz)) return false; for (const [c, s] of HUIT) if (hauteur(x + c * r, z + s * r) > 0) return false; return true; };
  /** Où l'on se pose près de (x, z) : un toit plat assez large, sinon la rue la plus proche. */
  function poserPres(x, z) {
    const t = solide.toit?.(x - ox, z - oz);
    if (t?.plat && t.h < 40 && dansVille(x, z) && HUIT.every(([c, s]) => { const v = solide.toit(x + c * 2.2 - ox, z + s * 2.2 - oz); return v && Math.abs(v.h - t.h) < 0.05; })) return { x, z, y: t.h };
    // (la place visée si elle est dégagée, sinon la rue d'à côté, sinon le coin libre le plus proche)
    if (degage(x, z, 2.4)) return { x, z, y: 0 };
    const R = rue?.(x - ox, z - oz); if (R && R.d < 32 && degage(R.x + ox, R.z + oz, 1)) return { x: R.x + ox, z: R.z + oz, y: 0 };
    for (const r of RONDS) { const n = r ? Math.max(8, Math.min(20, Math.round(r * 1.2))) : 1; for (let k = 0; k < n; k++) { const a = ((k + 0.5 * (r % 2)) / n) * Math.PI * 2, X = x + sin(a) * r, Z = z + cos(a) * r; if (degage(X, Z, 1)) return { x: X, z: Z, y: 0 }; } }
    return null;
  }
  /** Où irait une frappe chargée à p vers (dx, dz), unitaire : { x, y, z, id (la mission où l'on se pose), a (sa cloche) }, ou null. */
  function viser(dx, dz, p, parfaite = false) {
    const D = porteeDe(p, parfaite); let but = null, mieux = 1;
    // une mission dans l'axe, à peu près à cette distance : la frappe s'y pose
    for (const m of places()) {
      const mx = m.x - j.p.x, mz = m.z - j.p.z, d = hypot(mx, mz); if (d < 18) continue;
      const e = Math.abs(enrouler(atan2(mx, mz) - atan2(dx, dz))) / Math.max(0.09, 10 / d), f = Math.abs(d - D) / Math.max(12, 0.17 * D), k = Math.max(e, f);
      if (k < mieux) { mieux = k; but = { x: m.px, y: 0, z: m.pz, id: m.id }; }
    }
    if (but) { const a = tracer(j.p.x, B.y, j.p.z, but.x, but.y, but.z, hauteur); if (a.H < 2 * HAUT) return { ...but, p, a }; }
    // (près du bord de la carte, la frappe s'arrête au bord)
    const lx = bord - 8, k0 = Math.max(0, Math.min(1, dx ? (Math.sign(dx) * lx - (j.p.x - ox)) / (dx * D) : 1, dz ? (Math.sign(dz) * lx - (j.p.z - oz)) / (dz * D) : 1)); let c = null;
    for (const k of MOINS) {
      const l = poserPres(j.p.x + dx * D * k0 * k, j.p.z + dz * D * k0 * k); if (!l || hypot(l.x - j.p.x, l.z - j.p.z) < 6) continue;
      const a = tracer(j.p.x, B.y, j.p.z, l.x, l.y, l.z, hauteur); if (!c || a.H < c.a.H) c = { ...l, id: null, p, a }; if (a.H <= HAUT) break;
    }
    return c && c.a.H < 2 * HAUT ? c : null;
  }

  // ── la frappe ──
  /** La touche est enfoncée : elle se charge (en l'air aussi, pour enchaîner au rebond). */
  function armer() {
    if (B.charge || B.etat === 'tir') return; B.charge = { t: M.t, p: 0 }; tampon = null;
    if (B.etat === 'vol') return; B.etat = 'arme'; B.grand = false; B.pousse = 0;
    if (B.main === 'sans') { B.main = 'pied'; auPied(0.42, 0.75); }
  }
  function annuler() {
    B.charge = B.vise = B.tir = B.pret = null; tampon = null; if (B.etat !== 'arme' && B.etat !== 'tir') return;
    B.etat = 'libre'; if (j.g?.type === 'frappe') { if (j.ct) j.ct.t = -9; finirGeste(j); }
  }
  /** La touche est lâchée : (dx, dz), unitaire, vers où l'on regarde. */
  function lacher(dx, dz) {
    if (!B.charge) return; const p = B.charge.p; B.charge = null;
    if (B.etat === 'vol') { tampon = { p, dx, dz, t: M.t }; return; } // (lâchée en l'air : elle partira au rebond)
    if (B.etat !== 'arme') return;
    const parfaite = B.chaine > 0 && M.t - B.poseT < VOLEE[1]; tirer(viser(dx, dz, p, parfaite), parfaite);
  }
  function tirer(c, parfaite, vite = false) {
    B.vise = null; if (!c) { annuler(); M.ev('mur', { v: 1 }); return; }
    laisser(); B.parfaite = parfaite; B.chaine = parfaite ? B.chaine + 1 : 1; B.etat = 'tir';
    if (reduit) { arriver({ a: c.a, id: c.id, p: c.p, dx: 0, dz: 0 }); return; }
    B.tir = { c, t0: M.t, pied: B.pret, vite, part: false }; B.pret = null;
    // (à la main : il la lâche devant lui et la prend avant qu'elle touche le sol)
    if (B.main === 'main') { const s = sin(j.cap), k = cos(j.cap); B.main = 'pied'; B.prise = null; B.tir.vite = true; auPied(0.12, 0.8); b.p.x -= k * 0.27; b.p.z += s * 0.27; B.apparaitT = -9; }
  }
  const but = { x: 0, z: 0 }, pB = { x: 0, z: 0 }, FRAPPE = TIRS.frappe;
  /** Vers où part la balle : là où l'on va, sinon droit devant. */
  const versOu = (c) => { but.x = c ? c.x : j.p.x + sin(j.cap) * 30; but.z = c ? c.z : j.p.z + cos(j.cap) * 30; return but; };
  /** Un pas vers (x, z), à l'allure qui l'y mène dans T s, le corps déjà tourné comme il le sera au contact (hc). */
  function approcher(x, z, T, hc) {
    const it = j.int, dx = x - j.p.x, dz = z - j.p.z, l = hypot(dx, dz) || 1, vm = l / Math.max(0.15, T), v = Math.max(vm + 0.6 * Math.max(0, vm - vitesse()), Math.min(Math.sqrt(14 * l), 3.4));
    it.tourne = l > 0.9 && dx * sin(hc) + dz * cos(hc) < 0.35 * l ? null : hc; it.dx = dx / l; it.dz = dz / l; it.v = 0;
    it.allure = clamp(v / CORPS.vTrot, 0.15, 1); it.sprint = clamp((v - CORPS.vTrot) / (CORPS.vSprint - CORPS.vTrot), 0, 1);
  }
  /** Tenue à l'arrêt : un pied attend derrière, le corps se tourne vers où il vise ; mal placé, il se replace d'abord. */
  function seCaler() {
    const c = versOu(B.vise), it = j.int;
    if (B.main === 'main') { B.pret = j.arme = 1; it.tourne = capFrappe(j.cap, atan2(c.x - j.p.x, c.z - j.p.z), 1, FRAPPE.surface); return; }
    const C = choisirTir(j, b, c, 'frappe', true, 0, 0, B.pret), l = hypot(C.x - j.p.x, C.z - j.p.z);
    if (l > (tour ? 0.14 : 0.45)) {
      // (la visée a tourné : à petits pas, il tourne autour de sa balle ; tout droit, il lui marchait dessus)
      const a = atan2(j.p.x - b.p.x, j.p.z - b.p.z); let e = enrouler(atan2(C.x - b.p.x, C.z - b.p.z) - a); if (tour && Math.abs(e) > 2.2) e = Math.abs(e) * tour; tour = e < 0 ? -1 : 1;
      const k = a + clamp(e, -0.8, 0.8), n = Math.abs(e) > 0.4 ? 0.62 : hypot(C.x - b.p.x, C.z - b.p.z), dx = b.p.x + sin(k) * n - j.p.x, dz = b.p.z + cos(k) * n - j.p.z, d = hypot(dx, dz) || 1;
      B.pret = C.pied; it.tourne = C.hc; it.dx = dx / d; it.dz = dz / d; it.allure = clamp(0.4 + 3.2 * d, 0.5, 1.7) / CORPS.vTrot; return;
    }
    tour = 0; B.pret = j.arme = C.pied; it.tourne = C.hc;
  }
  /**
   * La balle n'est pas à sa place (poussée loin devant, en plein rebond, à la main, sur le trottoir d'à côté) : elle vient, en
   * roulant ou en retombant, là où ce pied va passer.
   */
  function amener(c) {
    if (Math.abs(B.hb - B.y) > 0.3 || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 6) auPied(0.5);
    const s = vitesse(), hb = atan2(c.x - j.p.x, c.z - j.p.z), pied = B.tir.pied ?? ((b.p.x - j.p.x) * cos(hb) - (b.p.z - j.p.z) * sin(hb) > 0 ? 0 : 1), cote = pied ? -1 : 1;
    const hc = capFrappe(j.cap, hb, pied, FRAPPE.surface), T = clamp(Math.abs(enrouler(hc - j.cap)) / 6, 0.22, 0.34), sh = sin(hc), ch = cos(hc);
    // (son élan, qui tourne vers le cap du contact : le même calcul que choisirTir)
    const an = s > 1.2 ? enrouler(atan2(j.v.x, j.v.z) - hc) * FRAPPE.garde : 0, kv = clamp(1.5 - Math.abs(an), 0, 1), vn = Math.min(Math.max(FRAPPE.allure[0] * s, FRAPPE.allure[1]), 1.8 + 5.7 * kv * kv);
    b.v.x = (j.p.x + 0.5 * (j.v.x + sin(hc + an) * vn) * T + sh * FRAPPE.ici[1] + ch * cote * FRAPPE.ici[0] - b.p.x) / T;
    b.v.z = (j.p.z + 0.5 * (j.v.z + cos(hc + an) * vn) * T + ch * FRAPPE.ici[1] - sh * cote * FRAPPE.ici[0] - b.p.z) / T;
    if (b.p.y > R + 0.05) b.v.y = (0.3 - b.p.y) / T + 4.905 * T; else { b.v.y = 0; rouler(b); }
  }
  /** Lâchée : la jambe part au premier pas où elle tombe juste (frappes.js), comme dans un match ; en attendant, il va à la balle. */
  function chercherTir() {
    const T = B.tir, c = versOu(T.c), att = M.t - T.t0; if (!B.auSol && att < 0.7) return; // (il saute : les pieds au sol d'abord)
    const force = T.vite || att > ATTEND; if (force) amener(c);
    const C = choisirTir(j, b, c, 'frappe', true, force ? 1 : 0.15 + 1.5 * att, 0, T.pied, 1);
    if (!C.ok && !force) { approcher(C.x, C.z, C.T, C.hc); return; }
    annulerTouche(M, j); j.tp = null; j.crochetT = 0; T.part = true;
    const D = tracerTir(j, C, 'frappe', { type: 'frappe', commande: 'frappe', humain: true }), F = D.F;
    lancerGeste(j, 'tir_frappe', { type: 'frappe', fin: F.duree, finApresImpact: F.duree - F.T, impact: F.T, donnees: D });
  }
  /** La jambe est partie : le corps se recale sur la balle, le pied y va, et elle s'en va quand il la touche. */
  function suivreTir() {
    const T = B.tir, gt = j.g; if (gt?.type !== 'frappe') { partir(T.c); return; }
    const reste = gt.impact - gt.t, D = gt.donnees, touche = reste <= 1e-6, d = touche ? 0 : recalerTir(j, gt, b); balleApres(b, Math.max(0, reste), pB);
    // (un mur ou un passant l'a retenu : elle vient jusqu'à sa jambe)
    if (d > 0.68) { const l = hypot(pB.x - j.p.x, pB.z - j.p.z) || 1, k = Math.min(6, (d - 0.62) / Math.max(0.04, reste)) / l; b.v.x -= (pB.x - j.p.x) * k; b.v.z -= (pB.z - j.p.z) * k; }
    const h = atan2(T.c.x - pB.x, T.c.z - pB.z), hx = sin(h), hz = cos(h), v = 18 + 8 * T.c.p;
    annoncer(j, M.t + Math.max(0, reste), D.pied, FRAPPE.surface, pB.x, Math.max(R, touche ? b.p.y : hauteurApres(b, reste)), pB.z, hx, hz, hx * v, hz * v); D.dit = 0;
    if (touche) { gt.fait = true; gt.impactAge = gt.age; partir(T.c); }
  }
  /** Vers où regarder en arrivant : devant soi, ou, face à un mur, dans la longueur de la rue. */
  function sortie(c, dx, dz) {
    const cap = atan2(dx, dz), R = c.y ? null : rue?.(c.x - ox, c.z - oz); let libre = true; for (let k = 2; k <= 12; k += 2) if (hauteur(c.x + dx * k, c.z + dz * k) > c.y + 1) libre = false;
    if (libre || !R || R.d > 6) return cap; const s = dx * R.ux + dz * R.uz < 0 ? -1 : 1; return atan2(R.ux * s, R.uz * s);
  }
  /** Le contact : le ballon s'en va, le joueur est emmené. */
  function partir(c) {
    const a = c.a, dx = (c.x - j.p.x) / a.d, dz = (c.z - j.p.z) / a.d, T = Math.min(4.2, 0.85 + (a.d + 0.8 * a.H) / 150);
    // (il tombe un peu devant l'endroit où le joueur se pose, s'il y a la place)
    const devant = c.y ? 0.6 : degage(c.x + dx * 1.6, c.z + dz * 1.6, 0.4) ? 1.6 : 0;
    B.tir = null; B.etat = 'vol'; B.auSol = false; B.air = 0;
    B.vol = { t: 0, T, Tb: T * 0.66, retard: DECOLLE, vers: sortie(c, dx, dz), s: c.id || c.y ? 2.5 : 6, u: 0, dx, dz, id: c.id, p: c.p, a, b: { ...a, x0: b.p.x, y0: B.hb + b.p.y, z0: b.p.z, x1: c.x + dx * devant, y1: c.y + R, z1: c.z + dz * devant }, balle: true, monte: false, pente: 0, v: 0 };
    M.ev('frappe', { p: 0.4 + 0.6 * c.p, parfaite: B.parfaite });
  }
  /** Elle rebondit pour lui : PREND s après qu'il s'est posé, elle retombe devant lui à la hauteur de ce qu'il lui tend. */
  function rebondir(V) {
    const P = AIR[TEND[recus++ % TEND.length]], l = 0.85 * V.s * PREND + P.ici[1], h = V.vers;
    b.w.x = b.w.y = b.w.z = 0; lancerVers(b, V.a.x1 + sin(h) * l, P.bien, V.a.z1 + cos(h) * l, V.T + V.retard - V.t + PREND);
  }
  function pasVol() {
    const V = B.vol; V.t += PAS; const cap = atan2(V.dx, V.dz);
    if (V.balle) {
      const u = V.t / V.Tb; if (u < 1) { surArc(V.b, allure(u, 0.8), q); b.p.x = q.x; b.p.z = q.z; B.hb = 0; b.p.y = q.y; b.v.x = V.dx * 8; b.v.z = V.dz * 8; b.v.y = 0; b.w.x = V.dz * 40; b.w.z = -V.dx * 40; }
      else { V.balle = false; b.p.x = V.b.x1; b.p.z = V.b.z1; B.hb = V.a.y1; b.p.y = R + 0.01; rebondir(V); M.ev('rebond', { f: 9 }); }
    } else pasLibre();
    const t = V.t - V.retard;
    if (t < 0) { pasCorps(j, PAS, false); murs(); return; }
    if (!V.monte) { V.monte = true; V.a = { ...V.a, x0: j.p.x, y0: B.y, z0: j.p.z }; j.g = null; j.mode = 'loco'; M.ev('envol', { p: V.p }); }
    const x = j.p.x, y = B.y, z = j.p.z; V.u = allure(t / V.T, 0.22); surArc(V.a, V.u, q); j.p.x = q.x; j.p.z = q.z; B.y = q.y; j.v.x = V.dx * 6; j.v.z = V.dz * 6;
    V.v = hypot(q.x - x, q.y - y, q.z - z) / PAS; V.pente = atan2(q.y - y, hypot(q.x - x, q.z - z) || 1e-6); { const c = V.u > 0.72 ? V.vers : cap; j.cap = enrouler(j.cap + clamp(enrouler(c - j.cap), -7 * PAS, 7 * PAS)); } B.air += PAS;
    if (t >= V.T) arriver(V);
  }
  function arriver(V) {
    const s = V.s; j.p.x = V.a.x1; j.p.z = V.a.z1; B.y = V.a.y1; B.vy = 0; B.auSol = true; B.air = 0; j.g = null; j.mode = 'loco'; if (V.vers != null) j.cap = V.vers; j.v.x = sin(j.cap) * s; j.v.z = cos(j.cap) * s; B.vol = null; B.etat = 'libre'; B.poseT = M.t; B.main = 'pied'; loin = 0;
    if (reduit) { B.saute = true; j.v.x = j.v.z = 0; }
    if (reduit || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 4) auPied(0.7); else { b.possesseur = null; b.recepteur = 0; b.dernier = 0; b.dernierT = M.t - 1; B.recoit = M.t; }
    j.cdT = M.t - 1; j.cdU = null; M.ev('atterrit', { v: V.v ?? 0, id: V.id ?? null });
    if (tampon) { // enchaînée : lâchée juste avant le rebond, elle est parfaite
      const c = tampon, parfaite = M.t - c.t < VOLEE[0]; tampon = null; tirer(viser(c.dx, c.dz, c.p, parfaite), parfaite, true);
    } else if (B.charge) B.etat = 'arme';
  }

  // ── elle retombe : il la prend ──
  /**
   * Comme dans un match (sim/gestes.js) : la poitrine, la cuisse ou le pied la prend au vol (preparerPrises, pasPrise), puis le pied la
   * pose quand elle retombe (amortir, poserPied) ; pareil quand il la sort de son sac. Vrai tant qu'il s'en occupe.
   */
  function prendre(d) {
    if (enPrise(j)) { avecVille(pasPrise); if (b.possesseur === 0) B.recoit = null; if (enPrise(j)) return true; }
    if (B.recoit != null) { avecVille(preparerPrises); if (enPrise(j)) return true; if (M.t - B.recoit < 0.55 && B.auSol && d < 4 && b.p.y > R + 0.1) { rabattre(); return true; } laisser(); }
    if (j.tp?.type === 'amorti') { if (pasProgramme(M, j)) { const T = j.tp; j.tp = null; b.dernier = 0; b.dernierT = M.t; poserPied(M, j, T); } return true; }
    return d < JEU.aimant.rayon && B.auSol && amortir(M, j);
  }
  /** Il tourne en se posant : elle se rabat un peu vers là où il sera. */
  function rabattre() {
    const T = B.recoit + PREND - M.t; if (T < 0.08) return;
    const x = (j.p.x + j.v.x * T + sin(j.cap) * 0.3 - b.p.x) / T - b.v.x, z = (j.p.z + j.v.z * T + cos(j.cap) * 0.3 - b.p.z) / T - b.v.z, k = Math.min(1, (14 * PAS) / (hypot(x, z) || 1)); b.v.x += x * k; b.v.z += z * k;
  }
  /** Tant qu'elle est en l'air, il ne la dépasse pas en sprintant et ne l'envoie pas à travers lui : devant lui, puis il se retourne avec elle. */
  function doucement(V) {
    if (b.p.y < R + 0.14 && B.recoit == null) return; V.s = 0; const e = enrouler(atan2(V.dx, V.dz) - j.cap), n = Math.abs(e), cote = n > 2 ? 0 : Math.sign(e) * COTE;
    if (!V.a || n < COTE) return; V.dx = sin(j.cap + cote); V.dz = cos(j.cap + cote); if (n > 2) V.a = clamp((vitesse() - 1) / 4, 0, V.a);
  }
  /** (j.aide : au bord d'un terrain, le contrôle longe la ligne ; dans la rue, il n'y en a pas) */
  function avecVille(f) { const a = j.aide; j.aide = 0; f(M, j); j.aide = a; }

  // ── un pas ──
  function murs() {
    const x = j.p.x, z = j.p.z; g.x = clamp(x - ox, -bord, bord); g.z = clamp(z - oz, -bord, bord); solide.glisser(g, CORPS_R, B.y);
    const nx = g.x + ox - x, nz = g.z + oz - z, l = hypot(nx, nz); if (l < 1e-7) return;
    j.p.x += nx; j.p.z += nz; const vn = (j.v.x * nx + j.v.z * nz) / l; if (vn < 0) { j.v.x -= (vn * nx) / l; j.v.z -= (vn * nz) / l; if (vn < -3) { B.pousse = 0; M.ev('mur', { v: -vn }); } }
  }
  function pasHauteur() {
    const h = hauteur(j.p.x, j.p.z), appui = h <= B.y + 0.5 ? h : 0;
    if (B.auSol && B.y - appui > 0.25) { B.auSol = false; B.vy = 0; } else if (B.auSol) B.y = appui;
    if (B.auSol) { B.air = 0; return; }
    B.air += PAS; B.vy -= GRAVITE * PAS; B.y += B.vy * PAS;
    if (B.y <= appui && B.vy <= 0) { const v = -B.vy; B.y = appui; B.vy = 0; B.auSol = true; M.ev('retombe', { v }); }
  }
  /** Le ballon, libre : la physique du match, contre les murs et sur les toits de la ville. */
  function pasLibre() {
    // (les panneaux et les buts du moteur sont autour de l'origine : la balle y est ramenée le temps du pas)
    const x = b.p.x, z = b.p.z; b.p.x = 0; b.p.z = 0; pasBalle(b, (type, f) => { if (type === 'rebond') M.ev('rebond', { f }); }); b.p.x += x; b.p.z += z; b.filet = null;
    const y = B.hb + b.p.y; g.x = clamp(b.p.x - ox, -bord, bord); g.z = clamp(b.p.z - oz, -bord, bord); solide.glisser(g, R + 0.02, y - 0.35 + MARCHE); // (une marche ne l'arrête pas)
    const nx = g.x + ox - b.p.x, nz = g.z + oz - b.p.z, l = hypot(nx, nz);
    if (l > 1e-7) { b.p.x += nx; b.p.z += nz; const vn = (b.v.x * nx + b.v.z * nz) / l; if (vn < 0) { b.v.x -= (1.55 * vn * nx) / l; b.v.z -= (1.55 * vn * nz) / l; if (vn < -2.5) M.ev('murBalle', { f: -vn }); } }
    const h = hauteur(b.p.x, b.p.z), s = h <= y + MARCHE ? h : B.hb; if (s !== B.hb) { b.p.y = Math.max(R, y - s); B.hb = s; }
  }
  /** Le ballon est trop loin de ses pieds : il lui revient en roulant. */
  function rappeler(d) {
    const s = vitesse(), tx = j.p.x + sin(j.cap) * 0.45 + j.v.x * 0.14, tz = j.p.z + cos(j.cap) * 0.45 + j.v.z * 0.14, rx = tx - b.p.x, rz = tz - b.p.z, l = hypot(rx, rz) || 1, v = Math.min(8, 1 + 3.4 * l);
    const ax = j.v.x + (rx / l) * v - b.v.x, az = j.v.z + (rz / l) * v - b.v.z, a = hypot(ax, az), k = Math.min(1, ((24 + s * 2) * PAS) / (a || 1)); b.v.x += ax * k; b.v.z += az * k; if (b.p.y < R + 0.03) rouler(b);
    b.possesseur = 0; b.dernierT = M.t; loin += d > JEU.aimant.rayon + 0.4 ? PAS : 0; if (loin > 1.4 || d > 16) auPied();
  }
  /** Le grand sprint : le pied pousse la balle loin devant, il court après ; elle reste dans l'axe de sa course. */
  function pousserLoin(ux, uz, vVoulue) {
    const s = vitesse(), rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, av = rx * ux + rz * uz, d = hypot(rx, rz), t = M.t - tPousse;
    if (j.tp) {
      if (!pasProgramme(M, j)) return; const pied = j.tp.pied; j.tp = null; B.pousse = Math.min(1, B.pousse + SPRINT.touche); tPousse = M.t;
      // là où il l'aura rattrapée, T s plus tard, en accélérant jusqu'à l'allure que cette touche lui donne
      const T = 1.25 + 0.55 * B.pousse, vt = SPRINT.v + (SPRINT.vMax - SPRINT.v) * B.pousse; let v = s, D = 0; for (let i = 0; i < 12; i++) { v = Math.min(vt, v + CORPS.a0 * Math.max(0.15, 1 - v / (1.08 * vt)) * (T / 12)); D += (v * T) / 12; }
      const v0 = clamp(vitesseTouche(D + 0.5 - av, T, 1), s + 1.8, 15.8); b.v.x = ux * v0; b.v.z = uz * v0; b.v.y = 0; rouler(b);
      marquerTouche(M, j, pied, b.v.x, b.v.z); j.cdT = M.t; j.cdU = atan2(ux, uz); j.cdSuite = M.t + T; b.possesseur = 0; b.dernierT = M.t; M.ev('pousser', { v: v0 - s, pousse: B.pousse }); return;
    }
    if (d < 1.02 && av > 0.12 && t > 0.4 && b.p.y < R + 0.2 && s > 3) { programmer(M, j, 'pousser', ux, uz, { h: atan2(ux, uz) }, { max: 0.16 }); return; }
    if (av < -0.1 || d > 7) { rappeler(d); return; }
    const lat = rx * uz - rz * ux, vl = b.v.x * uz - b.v.z * ux, al = clamp(-lat * 26 - vl * 9, -30, 30) * PAS; b.v.x += uz * al; b.v.z -= ux * al;
    // (elle ne s'arrête pas avant lui : il ne la dépasse jamais)
    const vb = b.v.x * ux + b.v.z * uz; if (av < 0.7 && vb < s) { b.v.x += ux * 12 * PAS; b.v.z += uz * 12 * PAS; } if (vVoulue < 1) B.grand = false;
  }
  function pas() {
    M.t += PAS;
    if (B.charge) B.charge.p = Math.min(1, (M.t - B.charge.t) / JAUGE);
    if (B.etat === 'vol') { pasVol(); return; }
    const it = j.int, s = vitesse(), pied = B.main === 'pied', d = pied ? hypot(b.p.x - j.p.x, b.p.z - j.p.z) : 9, meme = Math.abs(B.hb - B.y) < 0.3 && B.auSol, arme = B.etat === 'arme';
    it.dx = cmd.l > 0 ? cmd.dx : 0; it.dz = cmd.l > 0 ? cmd.dz : 0; it.allure = cmd.l; it.stickHumain = cmd.l; it.sprint = 0; it.v = 0; it.tourne = null; it.regard = null; it.vaBalle = it.contenir = false; j.arme = null;
    const sprint = cmd.sprint && cmd.l > 0.5 && !arme && B.etat === 'libre';
    if (sprint && !avantSprint && B.auSol) { fusee = SPRINT.fuseeT; M.ev('sprint', {}); } avantSprint = sprint;
    B.grand = sprint && pied; if (!B.grand) B.pousse = Math.max(0, B.pousse - PAS * 1.6);
    if (sprint) { it.sprint = 1; it.v = B.grand ? SPRINT.v + (SPRINT.vMax - SPRINT.v) * B.pousse : pied ? 0 : SPRINT.sans; }
    if (!B.auSol && s > 0.5) it.v = Math.max(it.v, s); // (en l'air, il garde son élan)
    noterVeut(M, j, it); if (pied && meme && !B.tir) { doucement(j.veut); if (suivreChute(M, j, it)) it.v = 0; } // (sa balle est en l'air : il va dessous)
    // (chargée à l'arrêt, un pied attend derrière ; dès qu'il bouge, il repart avec sa balle)
    const cale = arme && B.charge && M.t - B.charge.t > 0.08 && cmd.l < 0.12 && s < (tour ? 2 : 1.2) && B.auSol && libreDe() && B.recoit == null && (!pied || (meme && hypot(b.v.x, b.v.z) < 1.2 && b.p.y < R + 0.14)); if (cale) seCaler(); else { B.pret = null; tour = 0; }
    if (B.tir && !B.tir.part) chercherTir();
    pasCorps(j, PAS, pied && meme && !B.grand && !B.tir && !cale && d < JEU.aimant.rayon);
    if (fusee > 0 && sprint) { fusee -= PAS; const v = vitesse(), k = v > 0.5 && v < it.v ? Math.min(it.v, v + SPRINT.fusee * PAS) / v : 1; j.v.x *= k; j.v.z *= k; }
    murs(); pasHauteur();
    if (B.tir?.part) suivreTir(); if (B.etat === 'vol') return;
    if (!pied) { b.p.x = j.p.x; b.p.z = j.p.z; b.p.y = 1; B.hb = B.y; b.v.x = b.v.y = b.v.z = 0; return; }
    if (B.tir) { if (!B.tir.part && d > JEU.aimant.rayon - 0.12) rappeler(d); } else if (!cale) {
      if (meme && prendre(d)) loin = 0;
      else if (B.grand && meme) { const v = vitesse() || 1; pousserLoin(v > 1 ? j.v.x / v : cmd.dx, v > 1 ? j.v.z / v : cmd.dz, v); }
      else if (j.tp) { annulerTouche(M, j); j.tp = null; }
      else if (d > JEU.aimant.rayon - 0.12 || !meme) { if (B.auSol || d > 3) rappeler(d); if (!meme && B.auSol && Math.abs(B.hb + b.p.y - B.y) > 1.5 && (loin += PAS) > 0.7) auPied(); }
      else { loin = 0; b.possesseur = 0; b.dernierT = M.t; pasConduite(M, j); }
    }
    pasLibre();
  }
  const libreDe = () => j.mode === 'loco' && !j.g;

  Object.assign(B, {
    /** Ce que dit le stick : (dx, dz) unitaire dans le monde, l de 0 à 1 ; et la touche du sprint. */
    commander(dx, dz, l, sprint) { cmd.dx = dx; cmd.dz = dz; cmd.l = l; cmd.sprint = sprint; },
    sauter() {
      if (!B.auSol || B.etat !== 'libre' || !libreDe()) return false; const s = vitesse(); B.vy = SAUT; B.auSol = false; B.air = 0; annulerTouche(M, j); j.tp = null;
      if (CLIPS.saut) lancerGeste(j, 'saut', { taux: 1.15, rm: true, echelle: s / (4 * 1.15), type: 'saut', fin: duree('saut') * 0.92 }); M.ev('saute', {}); return true;
    },
    ballon, armer, annuler, lacher, viser,
    /** À chaque image, pendant la charge : où l'on irait, en regardant vers (dx, dz). */
    montrer(dx, dz) { B.vise = B.charge && B.etat === 'arme' ? viser(dx, dz, B.charge.p) : null; return B.vise; },
    /** Le pose là, debout, arrêté. */
    poser(x, z, cap, y = 0, main = B.main) {
      j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = j.v.z = 0; j.mode = 'loco'; j.g = null; j.tp = null; j.d = 0; B.y = y; B.vy = 0; B.auSol = true; B.air = 0; B.etat = 'libre'; B.charge = B.vise = B.tir = B.vol = B.prise = B.pret = B.recoit = null; B.pousse = 0; B.grand = false; B.chaine = 0; tampon = null; cmd.l = 0;
      B.main = main; auPied(); B.apparaitT = -9; B.saute = true; B.yv = B.y; garder(); acc = 0; alpha = 1;
    },
    avancer(dt) { acc += Math.min(0.1, dt > 0 ? dt : 0); let n = 0; while (acc >= PAS) { garder(); pas(); const e = B.y - B.yv; B.yv = B.auSol && Math.abs(e) < 0.6 ? B.yv + e * Math.min(1, PAS * 15) : B.y; acc -= PAS; n++; } alpha = acc / PAS; return n; },
    /** Le joueur à l'écran, entre les deux derniers pas : { x, y, z, cap }. */
    joueur(o) { const c = enrouler(j.cap - prec.cap), sauteLoin = hypot(j.p.x - prec.x, j.p.z - prec.z) > 3; if (sauteLoin) { o.x = j.p.x; o.y = B.y; o.z = j.p.z; o.cap = j.cap; return o; } o.x = prec.x + (j.p.x - prec.x) * alpha; o.y = prec.y + (B.yv - prec.y) * alpha; o.z = prec.z + (j.p.z - prec.z) * alpha; o.cap = Math.abs(c) > 1.2 ? j.cap : prec.cap + c * alpha; return o; },
    balle(o) { const y = B.hb + b.p.y; if (hypot(b.p.x - prec.bx, y - prec.by, b.p.z - prec.bz) > 3) { o.x = b.p.x; o.y = y; o.z = b.p.z; return o; } o.x = prec.bx + (b.p.x - prec.bx) * alpha; o.y = prec.by + (y - prec.by) * alpha; o.z = prec.bz + (b.p.z - prec.bz) * alpha; return o; },
    vitesse,
  });
  return B;
}
