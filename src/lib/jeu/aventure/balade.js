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
//               enchaîne, et porte plus loin ;
//   le ballon   au pied, à la main ou rangé.
//
// Pur : ni three, ni DOM (tools/bola27/aventure/banc.ts le joue). Le repère est celui de la métropole (geo.js) ; ox, oz : le
// centre de la ville. Les hauteurs : y, celle des semelles ; la balle compte la sienne au-dessus de ce qui la porte (hb), pour
// que le moteur, qui croit le sol à 0, joue pareil sur un toit.
import { creerCorps, pasCorps, lancerGeste, clamp, enrouler, impactDe, duree, piedA, racineA, versMonde } from '../sim/corps.js';
import { pasConduite, programmer, pasProgramme, marquerTouche, annulerTouche, rouler, vitesseTouche } from '../sim/gestes.js';
import { annoncer } from '../sim/foulee.js';
import { creerBalle, pasBalle } from '../sim/ballon.js';
import { intentionVide } from '../sim/ia.js';
import { CLIPS } from '../sim/clips.js';
import { GESTES } from '../sim/gestes-commandes.js';
import { BALLON, CORPS, JEU, PAS } from '../sim/constantes.js';

const R = BALLON.R, { hypot, atan2, sin, cos } = Math;
export const CORPS_R = 0.42;                 // m : la place du corps contre un mur
export const GRAVITE = 15, SAUT = 5.2;       // m/s², m/s : un saut de 0,9 m, plus nerveux qu'un vrai
export const SPRINT = { v: 7.6, vMax: 10.5, sans: 8.4, touche: 0.34, fusee: 9, fuseeT: 0.38 }; // m/s ; ce que donne une touche ; la poussée du départ (m/s², s)
export const JAUGE = 1;                      // s : la frappe à fond
export const PORTEE = [22, 320];             // m : d'un petit coup, à fond
export const VOLEE = [0.3, 0.2];             // s avant et après le rebond : la frappe enchaînée au bon moment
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
  const M = { t: 0, balle: b, joueurs: [j], phase: 'jeu', hors: null, arret: null, ev(type, d) { if (evts.length < 40) evts.push({ type, ...d }); } };
  j.int = intentionVide(); j.aide = 1; j.elan = 0;
  const cmd = { dx: 0, dz: 1, l: 0, sprint: false }, g = { x: 0, z: 0 }, q = { x: 0, y: 0, z: 0 }, q2 = { x: 0, y: 0, z: 0 };
  const B = {
    M, j, evts,
    etat: 'libre',                    // libre | arme (la frappe se charge) | tir (la jambe part) | vol
    main: 'pied',                     // pied | main | sans : où est le ballon
    y: 0, vy: 0, auSol: true, air: 0, // les semelles ; air : depuis combien de temps il a quitté le sol
    hb: 0,                            // ce qui porte la balle
    pousse: 0,                        // 0 à 1 : l'élan du grand sprint
    grand: false,                     // en grand sprint, la balle poussée loin devant
    charge: null, vise: null, tir: null, vol: null, prise: null,
    parfaite: false, chaine: 0, saute: false, poseT: -9, apparaitT: -9,
  };
  const hauteur = (x, z) => solide.hauteur(x - ox, z - oz), vitesse = () => hypot(j.v.x, j.v.z);
  const dansVille = (x, z) => Math.abs(x - ox) < bord - 5 && Math.abs(z - oz) < bord - 5;
  const prec = { x: 0, y: 0, z: 0, cap: 0, bx: 0, by: R, bz: 0 };
  let acc = 0, alpha = 1, loin = 0, tPousse = -9, avantSprint = false, fusee = 0, tampon = null;
  const garder = () => { prec.x = j.p.x; prec.y = B.y; prec.z = j.p.z; prec.cap = j.cap; prec.bx = b.p.x; prec.by = B.hb + b.p.y; prec.bz = b.p.z; };

  // ── le ballon, à sa place ──
  /** Le ballon au pied, tout de suite (en arrivant, ou quand il s'est perdu derrière un mur). */
  function auPied(d = 0.55, h = 0) {
    b.p.x = j.p.x + sin(j.cap) * d; b.p.z = j.p.z + cos(j.cap) * d; b.p.y = R + h; b.v.x = j.v.x; b.v.z = j.v.z; b.v.y = 0; b.w.x = b.w.y = b.w.z = 0; B.hb = B.y; b.filet = null; b.garde = null;
    g.x = b.p.x - ox; g.z = b.p.z - oz; if (solide.glisser(g, R + 0.03, B.y)) { b.p.x = g.x + ox; b.p.z = g.z + oz; }
    b.possesseur = 0; b.dernier = 0; b.dernierT = M.t; b.recepteur = null; annulerTouche(M, j); j.tp = null; j.cdT = M.t - 1; j.cdU = null; loin = 0; B.apparaitT = M.t;
  }
  /** Le suivant : au pied, à la main, rangé. */
  function ballon(vers = { pied: 'main', main: 'sans', sans: 'pied' }[B.main]) {
    if (B.etat !== 'libre' || vers === B.main) return B.main;
    if (vers === 'main') {
      B.prise = { t: M.t, x: b.p.x, y: B.hb + b.p.y, z: b.p.z, vient: B.main === 'pied' }; annulerTouche(M, j); j.tp = null;
      // (presque arrêté, il la soulève du pied ; lancé, elle lui monte à la main)
      if (B.main === 'pied' && vitesse() < 1.5 && CLIPS.kickup && !j.g && hypot(b.p.x - j.p.x, b.p.z - j.p.z) < 0.9) lancerGeste(j, 'kickup', { taux: 1.8, type: 'jongle', depuis: Math.max(0, impactDe('kickup') - 0.2) / duree('kickup'), fin: impactDe('kickup') + 0.2, donnees: {} });
      M.ev('prend', {});
    } else if (vers === 'pied') { auPied(0.42, 0.75); M.ev('pose', { v: 1 }); } else M.ev('range', {});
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
  function annuler() { B.charge = null; B.vise = null; tampon = null; if (B.etat === 'arme' || B.etat === 'tir') { B.etat = 'libre'; if (j.g?.type === 'frappe') { j.g = null; j.mode = 'loco'; } B.tir = null; } }
  /** La touche est lâchée : (dx, dz), unitaire, vers où l'on regarde. */
  function lacher(dx, dz) {
    if (!B.charge) return; const p = B.charge.p; B.charge = null;
    if (B.etat === 'vol') { tampon = { p, dx, dz, t: M.t }; return; } // (lâchée en l'air : elle partira au rebond)
    if (B.etat !== 'arme') return;
    const parfaite = B.chaine > 0 && M.t - B.poseT < VOLEE[1]; tirer(viser(dx, dz, p, parfaite), parfaite);
  }
  function tirer(c, parfaite) {
    B.vise = null; if (!c) { annuler(); M.ev('mur', { v: 1 }); return; }
    B.parfaite = parfaite; B.chaine = parfaite ? B.chaine + 1 : 1; B.etat = 'tir';
    if (reduit) { arriver({ a: c.a, id: c.id, p: c.p, dx: 0, dz: 0 }); return; }
    if (!B.tir) elan(atan2(c.x - j.p.x, c.z - j.p.z)); B.tir.c = c; B.tir.cap = atan2(c.x - j.p.x, c.z - j.p.z); B.tir.tenu = false; if (j.g) j.g.gel = false;
  }
  /** La jambe s'arme : la frappe du match (sim/gestes-commandes.js), du pied du côté de la balle. */
  function elan(cap) {
    const Gf = GESTES.frappe, enMain = B.main === 'main', cote = enMain ? -1 : (b.p.x - j.p.x) * cos(cap) - (b.p.z - j.p.z) * sin(cap);
    const nom = cote > 0.08 && CLIPS.strike_run_l ? 'strike_run_l' : 'strike_run', impact = impactDe(nom), depuis = Math.max(0, impact - 0.28), pied = nom.endsWith('_l') === (CLIPS.strike_run?.piedImpact?.pied === 'd') ? 0 : 1, s = vitesse();
    annulerTouche(M, j); j.tp = null; j.crochetT = 0;
    racineA(nom, depuis, q); const x0 = q.x, z0 = q.z; racineA(nom, impact, q); const taux = clamp((impact - depuis) / (Gf.t - 0.02), 0.8, 2.6), vc = hypot(q.x - x0, q.z - z0) / Math.max(0.05, impact - depuis);
    lancerGeste(j, nom, { taux, depuis: depuis / duree(nom), rm: true, echelle: clamp(Math.max(s, 1.4) / (Math.max(0.5, vc) * taux), 0.3, 2.6), type: 'frappe', impact, finApresImpact: Gf.apres, donnees: { pied, surface: Gf.surface, commande: 'frappe' } });
    B.tir = { c: null, cap, pied, tenu: true };
    if (enMain) { B.main = 'pied'; B.prise = null; auPied(0.45, 0.8); b.v.y = -1; }
  }
  function pasTir() {
    const T = B.tir, gt = j.g; if (!T) return;
    if (!gt || gt.type !== 'frappe') { B.tir = null; B.etat = T.c ? 'tir' : 'arme'; if (T.c) partir(T.c); return; }
    // (chargée à l'arrêt : la jambe reste armée tant que la touche est tenue)
    const tArme = gt.impact - 0.06 * gt.taux; if (T.tenu && gt.t >= tArme) { gt.gel = true; gt.t = tArme; }
    const rot = clamp(enrouler(T.cap - j.cap), -14 * PAS, 14 * PAS); j.cap = enrouler(j.cap + rot); gt.cap0 = enrouler(gt.cap0 + rot);
    if (gt.t < gt.impact) {
      // le ballon vient à l'endroit où ce pied va passer
      const reste = Math.max(PAS, (gt.impact - gt.t) / gt.taux), hx = sin(T.cap), hz = cos(T.cap);
      piedA(gt.nom, gt.impact, T.pied, q); versMonde(j.cap, q.x, q.z, q2); racineA(gt.nom, gt.impact, q); const ax = q.x, az = q.z; racineA(gt.nom, gt.t, q); versMonde(gt.cap0, (ax - q.x) * gt.echelle, (az - q.z) * gt.echelle, q);
      const bx = j.p.x + q.x + q2.x + hx * (R + 0.05), bz = j.p.z + q.z + q2.z + hz * (R + 0.05), k = T.tenu ? 7 : 1 / reste;
      b.v.x = clamp((bx - b.p.x) * k, -14, 14); b.v.z = clamp((bz - b.p.z) * k, -14, 14); if (B.hb !== B.y) { b.p.y += B.hb - B.y; B.hb = B.y; }
      annoncer(j, M.t + reste, T.pied, 'coudepied', bx, Math.max(R, b.p.y), bz, hx, hz, hx * 5, hz * 5); return;
    }
    if (!T.c) return; gt.fait = true; gt.impactAge = gt.age; marquerTouche(M, j, T.pied, sin(T.cap) * 5, cos(T.cap) * 5, 'coudepied'); partir(T.c);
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
    B.vol = { t: 0, T, Tb: T * 0.66, retard: 0.1, vers: sortie(c, dx, dz), u: 0, dx, dz, id: c.id, p: c.p, a, b: { ...a, x0: b.p.x, y0: B.hb + b.p.y, z0: b.p.z, x1: c.x + dx * devant, y1: c.y + R, z1: c.z + dz * devant }, balle: true, monte: false, pente: 0, v: 0 };
    M.ev('frappe', { p: 0.4 + 0.6 * c.p, parfaite: B.parfaite });
  }
  function pasVol() {
    const V = B.vol; V.t += PAS; const cap = atan2(V.dx, V.dz);
    if (V.balle) {
      const u = V.t / V.Tb; if (u < 1) { surArc(V.b, allure(u, 0.8), q); b.p.x = q.x; b.p.z = q.z; B.hb = 0; b.p.y = q.y; b.v.x = V.dx * 8; b.v.z = V.dz * 8; b.v.y = 0; b.w.x = V.dz * 40; b.w.z = -V.dx * 40; }
      else { V.balle = false; b.p.x = V.b.x1; b.p.z = V.b.z1; B.hb = V.a.y1; b.p.y = R + 0.01; b.v.x = V.dx * 0.7; b.v.z = V.dz * 0.7; b.v.y = 5.5; b.w.x = b.w.z = 0; M.ev('rebond', { f: 9 }); }
    } else pasLibre();
    const t = V.t - V.retard;
    if (t < 0) { pasCorps(j, PAS, false); murs(); return; }
    if (!V.monte) { V.monte = true; V.a = { ...V.a, x0: j.p.x, y0: B.y, z0: j.p.z }; M.ev('envol', { p: V.p }); }
    // (la jambe finit son geste pendant qu'il décolle)
    if (j.g) { j.g.t += PAS * j.g.taux; if (j.g.t > j.g.impact + 0.3) { j.g = null; j.mode = 'loco'; } }
    const x = j.p.x, y = B.y, z = j.p.z; V.u = allure(t / V.T, 0.22); surArc(V.a, V.u, q); j.p.x = q.x; j.p.z = q.z; B.y = q.y; j.v.x = V.dx * 6; j.v.z = V.dz * 6;
    V.v = hypot(q.x - x, q.y - y, q.z - z) / PAS; V.pente = atan2(q.y - y, hypot(q.x - x, q.z - z) || 1e-6); { const c = V.u > 0.72 ? V.vers : cap; j.cap = enrouler(j.cap + clamp(enrouler(c - j.cap), -7 * PAS, 7 * PAS)); } B.air += PAS;
    if (t >= V.T) arriver(V);
  }
  function arriver(V) {
    const s = V.id ? 2.5 : V.a.y1 ? 2.5 : 6; j.p.x = V.a.x1; j.p.z = V.a.z1; B.y = V.a.y1; B.vy = 0; B.auSol = true; B.air = 0; j.g = null; j.mode = 'loco'; if (V.vers != null) j.cap = V.vers; j.v.x = sin(j.cap) * s; j.v.z = cos(j.cap) * s; B.vol = null; B.etat = 'libre'; B.poseT = M.t; B.main = 'pied'; loin = 0;
    if (reduit) { B.saute = true; j.v.x = j.v.z = 0; }
    if (reduit || hypot(b.p.x - j.p.x, b.p.z - j.p.z) > 4) auPied(0.7);
    b.possesseur = 0; j.cdT = M.t - 1; j.cdU = null; M.ev('atterrit', { v: V.v ?? 0, id: V.id ?? null });
    if (tampon) { // enchaînée : lâchée juste avant le rebond, elle est parfaite
      const c = tampon, parfaite = M.t - c.t < VOLEE[0]; tampon = null; tirer(viser(c.dx, c.dz, c.p, parfaite), parfaite);
    } else if (B.charge) B.etat = 'arme';
  }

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
    const y = B.hb + b.p.y; g.x = clamp(b.p.x - ox, -bord, bord); g.z = clamp(b.p.z - oz, -bord, bord); solide.glisser(g, R + 0.02, y - 0.35);
    const nx = g.x + ox - b.p.x, nz = g.z + oz - b.p.z, l = hypot(nx, nz);
    if (l > 1e-7) { b.p.x += nx; b.p.z += nz; const vn = (b.v.x * nx + b.v.z * nz) / l; if (vn < 0) { b.v.x -= (1.55 * vn * nx) / l; b.v.z -= (1.55 * vn * nz) / l; if (vn < -2.5) M.ev('murBalle', { f: -vn }); } }
    const h = hauteur(b.p.x, b.p.z), s = h <= y + 0.05 ? h : B.hb; if (s !== B.hb) { b.p.y = y - s; B.hb = s; }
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
    it.dx = cmd.l > 0 ? cmd.dx : 0; it.dz = cmd.l > 0 ? cmd.dz : 0; it.allure = cmd.l; it.stickHumain = cmd.l; it.sprint = 0; it.v = 0;
    const sprint = cmd.sprint && cmd.l > 0.5 && !arme && B.etat === 'libre';
    if (sprint && !avantSprint && B.auSol) { fusee = SPRINT.fuseeT; M.ev('sprint', {}); } avantSprint = sprint;
    B.grand = sprint && pied; if (!B.grand) B.pousse = Math.max(0, B.pousse - PAS * 1.6);
    if (sprint) { it.sprint = 1; it.v = B.grand ? SPRINT.v + (SPRINT.vMax - SPRINT.v) * B.pousse : pied ? 0 : SPRINT.sans; }
    if (!B.auSol && s > 0.5) it.v = Math.max(it.v, s); // (en l'air, il garde son élan)
    // (chargée à l'arrêt, la jambe s'arme ; dès qu'il bouge, il la repose)
    if (arme && !B.tir && cmd.l < 0.12 && s < 0.8 && B.auSol && B.charge && M.t - B.charge.t > 0.1 && libreDe()) elan(B.vise ? atan2(B.vise.x - j.p.x, B.vise.z - j.p.z) : j.cap);
    else if (arme && B.tir?.tenu && cmd.l > 0.2) { j.g = null; j.mode = 'loco'; B.tir = null; }
    pasCorps(j, PAS, pied && meme && !B.grand && !B.tir && d < JEU.aimant.rayon);
    if (fusee > 0 && sprint) { fusee -= PAS; const v = vitesse(), k = v > 0.5 && v < it.v ? Math.min(it.v, v + SPRINT.fusee * PAS) / v : 1; j.v.x *= k; j.v.z *= k; }
    murs(); pasHauteur();
    if (B.tir) pasTir(); if (B.etat === 'vol') return;
    if (!pied) { b.p.x = j.p.x; b.p.z = j.p.z; b.p.y = 1; B.hb = B.y; b.v.x = b.v.y = b.v.z = 0; return; }
    if (!B.tir) {
      if (B.grand && meme) { const v = vitesse() || 1; pousserLoin(v > 1 ? j.v.x / v : cmd.dx, v > 1 ? j.v.z / v : cmd.dz, v); }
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
      j.p.x = x; j.p.z = z; j.cap = cap; j.v.x = j.v.z = 0; j.mode = 'loco'; j.g = null; j.tp = null; j.d = 0; B.y = y; B.vy = 0; B.auSol = true; B.air = 0; B.etat = 'libre'; B.charge = B.vise = B.tir = B.vol = B.prise = null; B.pousse = 0; B.grand = false; B.chaine = 0; tampon = null; cmd.l = 0;
      B.main = main; auPied(); B.apparaitT = -9; B.saute = true; garder(); acc = 0; alpha = 1;
    },
    avancer(dt) { acc += Math.min(0.1, dt > 0 ? dt : 0); let n = 0; while (acc >= PAS) { garder(); pas(); acc -= PAS; n++; } alpha = acc / PAS; return n; },
    /** Le joueur à l'écran, entre les deux derniers pas : { x, y, z, cap }. */
    joueur(o) { const c = enrouler(j.cap - prec.cap), sauteLoin = hypot(j.p.x - prec.x, j.p.z - prec.z) > 3; if (sauteLoin) { o.x = j.p.x; o.y = B.y; o.z = j.p.z; o.cap = j.cap; return o; } o.x = prec.x + (j.p.x - prec.x) * alpha; o.y = prec.y + (B.y - prec.y) * alpha; o.z = prec.z + (j.p.z - prec.z) * alpha; o.cap = Math.abs(c) > 1.2 ? j.cap : prec.cap + c * alpha; return o; },
    balle(o) { const y = B.hb + b.p.y; if (hypot(b.p.x - prec.bx, y - prec.by, b.p.z - prec.bz) > 3) { o.x = b.p.x; o.y = y; o.z = b.p.z; return o; } o.x = prec.bx + (b.p.x - prec.bx) * alpha; o.y = prec.by + (y - prec.by) * alpha; o.z = prec.bz + (b.p.z - prec.bz) * alpha; return o; },
    vitesse,
  });
  return B;
}
