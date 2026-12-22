// Le temps qu'il fait dans le mode histoire (22/12/2026, Ilyes : « ajoute des fois de la pluie, change le temps »).
// Pur, sans three ni DOM : le banc (tools/bola27/aventure/banc.ts) le lit tel quel.
//
// Deux choses tournent, chacune à son rythme : l'heure (un jour dure une douzaine de minutes, la nuit passe plus vite que
// le jour) et la météo (un ciel clair, voilé, couvert, une pluie ; chaque état dure une à trois minutes, on passe de l'un
// à l'autre en vingt secondes). creerTemps() les fait avancer ; ambiance() en tire tout ce que la scène doit savoir : où
// est le soleil, sa couleur, celle du ciel, le brouillard, les lampadaires, les fenêtres allumées, le sol mouillé.
//
// Les couleurs sortent en linéaire, comme three les veut. Rien ici ne s'affiche.

const borne = (v, a, b) => Math.max(a, Math.min(b, v)), RAD = Math.PI / 180;
export const lisse = (a, b, v) => { const t = borne((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lin = (h) => [1, 3, 5].map((k) => { const v = parseInt(h.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const mel = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);

// le soleil de chaque monde : son lever, son coucher, sa hauteur à midi (en décembre ; un peu relevée au nord, sinon les
// rues étroites ne verraient jamais la lumière), et de quel côté il passe (z vers le sud ; à Rio, l'été, il passe au nord)
export const CIEL = {
  nord: { lever: 7.6, coucher: 17.4, haut: 41, sud: 1, large: 66 },
  tokyo: { lever: 6.7, coucher: 17.1, haut: 44, sud: 1, large: 68 },
  rio: { lever: 5.4, coucher: 18.8, haut: 68, sud: -1, large: 88 },
};
/** La hauteur du soleil (degrés, négative la nuit) et son azimut depuis le sud (degrés, positif vers l'ouest) à l'heure h. */
export function soleilA(h, monde = 'nord') {
  const c = CIEL[monde], j = c.coucher - c.lever, t = (h - c.lever) / j;
  if (t >= 0 && t <= 1) return { e: c.haut * Math.sin(Math.PI * t), a: (t * 2 - 1) * c.large };
  const u = ((h - c.coucher + 24) % 24) / (24 - j); return { e: -34 * Math.sin(Math.PI * u), a: c.large + u * (360 - 2 * c.large) };
}

// ── les couleurs du ciel selon la hauteur du soleil (degrés) : zénith, horizon, lueur autour du soleil ──
const PALIERS = [
  { e: -14, z: '#091226', h: '#1a263f', l: '#000000', c: '#ff5a24', i: 0, amb: 0.8 },
  { e: -6, z: '#1b3a78', h: '#7a6f96', l: '#8a3a2c', c: '#ff5a24', i: 0, amb: 1.15 },
  { e: -1.5, z: '#365f9f', h: '#eda076', l: '#ff7f42', c: '#ff7a44', i: 0, amb: 1.5 },
  { e: 2, z: '#4a7ab6', h: '#fbbc88', l: '#ff9450', c: '#ff9a5e', i: 2.1, amb: 1.6 },
  { e: 9, z: '#4384c8', h: '#f6d2a0', l: '#ffb86c', c: '#ffbf84', i: 3.6, amb: 1.95 },
  { e: 20, z: '#3a80cc', h: '#dfe2dc', l: '#ffd9a0', c: '#ffd9a8', i: 4.1, amb: 2.15 },
  { e: 40, z: '#3079cc', h: '#c9dfee', l: '#fff0d2', c: '#fff0da', i: 4.3, amb: 2.3 },
].map((p) => ({ ...p, z: lin(p.z), h: lin(p.h), l: lin(p.l), c: lin(p.c) }));
function palier(e) {
  if (e <= PALIERS[0].e) return PALIERS[0]; const n = PALIERS.length; if (e >= PALIERS[n - 1].e) return PALIERS[n - 1];
  let k = 1; while (PALIERS[k].e < e) k++; const A = PALIERS[k - 1], B = PALIERS[k], t = (e - A.e) / (B.e - A.e);
  return { z: mel(A.z, B.z, t), h: mel(A.h, B.h, t), l: mel(A.l, B.l, t), c: mel(A.c, B.c, t), i: A.i + (B.i - A.i) * t, amb: A.amb + (B.amb - A.amb) * t };
}
const GRIS = { jour: [lin('#8b959d'), lin('#b6bdc2')], nuit: [lin('#10151f'), lin('#232a38')] }, LUNE = lin('#a3b6ea');
// la ville éclaire les nuages par-dessous, la nuit : orange au Nord, doré à Rio, un gris chaud à Tokyo
const HALO_VILLE = { nord: lin('#463c30'), rio: lin('#5e5136'), tokyo: lin('#453f3b') };

/**
 * Tout ce que la scène doit savoir d'un instant. h : l'heure ; couvert, pluie, mouille : 0 à 1.
 * Rend { soleil (direction de la lumière, unitaire), disque (celle de l'astre), couleur, force, zenith, horizon, lueur,
 * ambiance (couleur et force du ciel sur les choses), nuit, allume, fenetres, brume: [près, loin], expo, couvert, pluie, mouille }.
 */
export function ambiance({ h, couvert = 0, pluie = 0, mouille = 0, monde = 'nord' }) {
  const { e, a } = soleilA(h, monde), sud = CIEL[monde].sud, p = palier(e), jour = lisse(-7, 9, e), nuit = 1 - lisse(-9, 1, e);
  const dir = (el, az) => { const c = Math.cos(el * RAD); return [-Math.sin(az * RAD) * c, Math.sin(el * RAD), Math.cos(az * RAD) * c * sud]; };
  // la lumière ne rase jamais tout à fait : sous sept degrés, les ombres n'auraient plus de fin ; la nuit, c'est la lune
  const lune = e < -2.2, disque = dir(e, a), soleil = lune ? dir(48, -38) : dir(Math.max(7, e), a), n = couvert * 0.94;
  const gz = mel(GRIS.nuit[0], GRIS.jour[0], jour), gh = mel(GRIS.nuit[1], GRIS.jour[1], jour), ville = HALO_VILLE[monde];
  const zenith = mel(p.z, gz, n), horizon = mel(p.h, gh, n * 0.92).map((v, k) => v + ville[k] * nuit * (0.32 + 0.9 * couvert));
  const force = lune ? 0.62 * lisse(-2.2, -9, e) * (1 - 0.85 * couvert) : p.i * (1 - 0.95 * lisse(0.25, 1, couvert) - 0.2 * lisse(0, 0.4, couvert) * (couvert < 0.25 ? 1 : 0.0));
  const allume = Math.max(1 - lisse(-3, 5, e), lisse(0.8, 1, couvert) * lisse(26, 12, e) * 0.8);
  // le soir, deux fenêtres sur trois ; après minuit, une sur six ; par temps gris, quelques-unes
  const tard = h > 12 ? lisse(24.4, 21.8, h) : lisse(5.6, 7, h), fenetres = allume * (0.15 + 0.5 * tard);
  const loin = 3600 * (1 - 0.80 * pluie) * (1 - 0.34 * couvert) * (1 - 0.25 * nuit), pres = 260 * (1 - 0.90 * pluie) * (1 - 0.4 * couvert); // (sous la pluie, la rue s'efface au bout)
  const brut = mel(zenith, horizon, 0.5), gris = brut[0] * 0.3 + brut[1] * 0.55 + brut[2] * 0.15, cielSol = mel(brut, [gris * 0.985, gris, gris * 1.05], 0.9), m = Math.max(...cielSol, 0.02); // (l'ombre tire vers le bleu, sans devenir bleue)
  return {
    h, e, soleil, disque, couleur: lune ? LUNE : p.c, force, zenith, horizon, lueur: p.l.map((v) => v * (1 - 0.9 * couvert)),
    ambiance: { couleur: cielSol.map((v) => v / m), force: p.amb * (1 + 0.12 * couvert * jour) }, nuit, allume, fenetres, brume: [pres, loin],
    expo: 1.12 + 0.55 * lisse(2, -8, e) + 0.1 * couvert * jour, couvert, pluie, mouille, lune,
  };
}

// ── la météo : ce qui peut suivre quoi, et combien de temps ──
export const METEOS = {
  clair: { couvert: 0.06, pluie: 0, duree: [90, 170], suite: ['voile', 'voile', 'couvert'] },
  voile: { couvert: 0.42, pluie: 0, duree: [60, 120], suite: ['clair', 'clair', 'couvert', 'pluie'] },
  couvert: { couvert: 0.94, pluie: 0, duree: [50, 100], suite: ['pluie', 'pluie', 'voile'] },
  pluie: { couvert: 1, pluie: 1, duree: [70, 130], suite: ['couvert', 'voile', 'voile'] },
};
// les réveils : à chaque chute, une autre lumière (le premier est le plus beau : le soir qui tombe)
export const DEPARTS_TEMPS = {
  nord: [[16.1, 'clair'], [18.6, 'couvert'], [9.6, 'voile'], [21.4, 'pluie'], [13.2, 'clair'], [17.1, 'voile'], [11, 'pluie']],
  rio: [[17.6, 'clair'], [10, 'clair'], [20.5, 'voile'], [14.5, 'pluie'], [18.6, 'voile']],
  tokyo: [[20.6, 'pluie'], [15.6, 'clair'], [17.3, 'voile'], [22, 'clair'], [10.5, 'couvert']],
};
/** Les instants qu'on peut demander par leur nom (?temps=nuit) : une heure et une météo. */
export const NOMS_TEMPS = { matin: [9, 'clair'], jour: [13, 'clair'], soir: [16.4, 'clair'], couchant: [17.15, 'clair'], couvert: [13, 'couvert'], pluie: [14.5, 'pluie'], nuit: [21, 'clair'], 'nuit-pluie': [21, 'pluie'] };

/** Le temps d'un monde. vitesse : 1, le rythme normal ; 0, tout s'arrête. */
export function creerTemps({ monde = 'nord', graine = 1, heure = null, meteo = 'clair', vitesse = 1 } = {}) {
  let s = graine >>> 0 || 1; const r = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; r(); r();
  const T = { monde, h: heure ?? DEPARTS_TEMPS[monde][0][0], meteo, couvert: METEOS[meteo].couvert, pluie: METEOS[meteo].pluie, mouille: METEOS[meteo].pluie ? 1 : 0, reste: 0, vitesse };
  const duree = (m) => { const [a, b] = METEOS[m].duree; return a + r() * (b - a); }; T.reste = duree(meteo);
  const glisse = (a, b, dt, s2) => (a < b ? Math.min(b, a + dt / s2) : Math.max(b, a - dt / s2));
  return {
    T,
    /** Une heure et une météo, tout de suite. */
    regler(h, m) { T.h = h; T.meteo = m; T.couvert = METEOS[m].couvert; T.pluie = METEOS[m].pluie; T.mouille = T.pluie ? 1 : 0; T.reste = duree(m); },
    avancer(dt) {
      const d = dt * T.vitesse; if (!(d > 0)) return; const c = CIEL[monde], jour = T.h > c.lever - 1 && T.h < c.coucher + 0.8;
      T.h = (T.h + d / (jour ? 44 : 22)) % 24; // (s de jeu par heure : 44 le jour, 22 la nuit)
      T.reste -= d; if (T.reste <= 0) { const l = METEOS[T.meteo].suite; T.meteo = l[Math.floor(r() * l.length)]; T.reste = duree(T.meteo); }
      const but = METEOS[T.meteo]; T.couvert = glisse(T.couvert, but.couvert, d, 20);
      // il ne pleut que d'un ciel déjà bouché, et le sol met une minute à sécher
      T.pluie = glisse(T.pluie, T.couvert > 0.8 ? but.pluie : 0, d, 9); T.mouille = glisse(T.mouille, T.pluie > 0.2 ? 1 : 0, d, T.pluie > 0.2 ? 11 : 65);
    },
    lire: () => ambiance(T),
  };
}
