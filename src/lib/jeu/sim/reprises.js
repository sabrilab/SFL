// Les reprises d'une balle en l'air, dessinées à la main (22/12, Bola : « lorsque un joueur reçoit une balle sur un centre, qu'il
// puisse, au lieu de faire juste des têtes simples […], en fonction de comment on reçoit le ballon, faire une belle reprise de volée,
// ou bien un ciseau, ou bien même la tête, qu'elle soit mieux faite, pas juste droite »). Avant, un clip choisi sur la seule hauteur
// de la balle : une tête debout presque à chaque fois, et un centre sur deux sans aucun geste.
//
// Ici, on suit la balle des yeux sur tout son vol (volDe), et on cherche où, quand et comment la reprendre (choisirReprise) : à quelle
// hauteur elle passera là où il peut être, de quel côté elle vient, comment il est tourné, ce qu'il lui faudrait courir. Sept gestes :
//
//   volee           elle retombe devant lui, entre le genou et la ceinture : le cou-de-pied (l'intérieur pour une passe) monte dedans
//   voleeCote       à la ceinture, sur le côté : le corps se couche sur l'appui, la jambe passe à l'horizontale
//   ciseau          plus haut encore : il saute, une jambe monte, l'autre claque la balle ; il retombe sur la hanche et la main
//   retourne        dos au but : le retourné ; il retombe sur le dos, les deux mains dessous
//   tete            à hauteur de tête : le buste s'arme en arrière et se détord, le front la dévie vers le but
//   teteSautee      plus haut : un pied d'appel, il se suspend, et claque
//   tetePlongeante  basse, devant lui : il se jette
//
// Le corps suit ensuite un trajet écrit d'avance (tracerReprise : une course qui rejoint sa place, puis, s'il saute, une vraie parabole),
// recalé sur la balle, qui vole toujours librement (recalerReprise). Le rendu dessine le reste sur la même horloge (rendu/reprises.js).
//
// Repère du geste : le corps au contact, S le côté de la jambe qui frappe (pour une tête : le côté d'où vient la balle), x vers S,
// z devant, y le haut. c : +1 si S est sa gauche.
//
//   y       [au plus bas, la meilleure, au plus haut] la hauteur de la balle au contact (m)
//   T       [au plus court, le bon rythme, au plus long] du départ du geste au contact (s)
//   ouvre   [au moins, le mieux, au plus] l'angle du corps au contact, vers S, par rapport à là où part la balle (rad)
//   ici     [x, z] où est la balle au contact ; jeu : [x, z] ce qu'on accepte autour (m)
//   saut    ses pieds quittent l'herbe tant de temps avant le contact (s ; 0 : il reste sur son appui)
//   vite    [devant, derrière, de côté] son allure au contact, au plus (m/s) ; elan : au moins, vers l'avant
//   apres   [s, k] debout, il rend la main tant de temps après le contact (ou la retombée), à k × son allure ; chute : il finit au sol
//   tourne  de combien il tourne encore après le contact (rad, vers S ; négatif : il suit sa jambe)
//   force   ce que vaut sa puissance à côté d'une frappe au sol ; erreur : ce qu'il y perd en précision (rad)
//   bas     (23/12) plus près de lui de tant quand elle est au plus bas : sa jambe descend au lieu d'aller devant (m)
//   prise   jusqu'où la jambe (ou la tête) va chercher une balle qui n'est pas tout à fait là (m)
//   base    à hauteur égale, ce qu'il préfère (le moins cher)
//
// Pur : ni three, ni DOM ; les maths de maths.js (le jeu en ligne).
import { G, PAS } from './constantes.js';
import { predire } from './ballon.js';
import { clamp, enrouler } from './corps.js';
import { auPlan, corriger } from './figures.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { GLISSE } from './tacles.js';

const DEG = Math.PI / 180;

export const REPRISES = {
  volee: { y: [0.34, 0.6, 0.9], T: [0.16, 0.27, 0.4], ouvre: [2 * DEG, 20 * DEG, 40 * DEG], ici: [0.15, 0.84], bas: 0.12, jeu: [0.13, 0.12], saut: 0, vite: [6, 1.6, 2.4], apres: [0.3, 0.8], tourne: -18 * DEG, force: 0.92, erreur: 3 * DEG, prise: 0.27, base: 0.1 },
  voleeCote: { y: [0.6, 0.9, 1.2], T: [0.2, 0.33, 0.46], ouvre: [34 * DEG, 52 * DEG, 72 * DEG], ici: [0.6, 0.6], jeu: [0.12, 0.12], saut: 0, vite: [3.8, 1.8, 2], apres: [0.38, 0.7], tourne: -40 * DEG, force: 0.97, erreur: 3.5 * DEG, prise: 0.27, base: 0 },
  ciseau: { y: [0.96, 1.26, 1.62], T: [0.35, 0.46, 0.58], ouvre: [22 * DEG, 40 * DEG, 66 * DEG], ici: [0.68, 0.5], jeu: [0.12, 0.13], saut: 0.21, vite: [3.4, 1.8, 1.9], chute: true, tourne: -52 * DEG, force: 0.92, erreur: 4.5 * DEG, prise: 0.27, base: 0.75 },
  retourne: { y: [1.2, 1.58, 2], T: [0.4, 0.52, 0.64], ouvre: [150 * DEG, 180 * DEG, 210 * DEG], ici: [0.07, 0.34], jeu: [0.12, 0.14], saut: 0.25, vite: [2, 2.6, 1.4], chute: true, tourne: -10 * DEG, force: 0.84, erreur: 5.5 * DEG, prise: 0.27, base: 0.85 },
  tete: { y: [1.42, 1.64, 1.8], T: [0.16, 0.29, 0.42], ouvre: null, ici: [0, 0.31], jeu: [0.05, 0.07], saut: 0, vite: [6, 1.5, 1.6], apres: [0.3, 0.85], tourne: -12 * DEG, force: 1, erreur: 3 * DEG, prise: 0.17, base: 0.35 },
  teteSautee: { y: [1.72, 1.98, 2.36], T: [0.34, 0.46, 0.62], ouvre: null, ici: [0, 0.3], jeu: [0.05, 0.08], saut: 0.2, vite: [5, 1.2, 1.4], apres: [0.12, 0.8], tourne: -12 * DEG, force: 1.06, erreur: 3.5 * DEG, prise: 0.17, base: 0.4 },
  tetePlongeante: { y: [0.52, 0.86, 1.22], T: [0.26, 0.36, 0.46], ouvre: null, ici: [0, 0.9], jeu: [0.05, 0.12], saut: 0.17, vite: [7, -2.4, 1.3], elan: 2.4, chute: true, tourne: 0, force: 1.08, erreur: 4 * DEG, prise: 0.19, base: 0.7 },
};
for (const n of Object.keys(REPRISES)) REPRISES[n].nom = n;
export const estTete = (n) => n === 'tete' || n === 'teteSautee' || n === 'tetePlongeante';
/** Une reprise se finit-elle au sol ? */
export const finitAuSol = (n) => !!REPRISES[n]?.chute;

/** Ce qu'il peut tenter : un tir, tout ; R2 + ○, l'acrobatique ; une passe, un dégagement : la tête ou l'intérieur du pied. */
const TOUT = Object.keys(REPRISES), ACRO = ['voleeCote', 'ciseau', 'retourne', 'volee'], PASSE = ['volee', 'tete', 'teteSautee'];

/** Le vol de la balle, un point tous les deux pas de jeu ; relu tant que personne ne la touche. */
const H = 2 * PAS, NV = 78; // (1,3 s)
export function volDe(m, dm) {
  const b = m.balle, V = dm.vol;
  if (V && b.dernierT === V.touche && m.t - V.t0 < 0.45) { V.i = Math.round((m.t - V.t0) / H); return V; }
  const N = V ?? { t0: 0, touche: 0, i: 0, n: 0, x: new Float64Array(NV), y: new Float64Array(NV), z: new Float64Array(NV) };
  N.t0 = m.t; N.touche = b.dernierT; N.i = 0; N.n = 1; N.x[0] = b.p.x; N.y[0] = b.p.y; N.z[0] = b.p.z;
  let k = 0;
  predire(b, (q) => { if (++k % 2 === 0) { N.x[N.n] = q.p.x; N.y[N.n] = q.p.y; N.z[N.n] = q.p.z; N.n++; } return N.n >= NV; }, NV * H);
  dm.vol = N;
  return N;
}

/** Les humeurs, humain puis IA : en dessous, acrobate ; puis volées ; puis têtes ; puis tête sautée ; au-delà, tête plongeante. */
const HUMEURS = [[0.32, 0.58, 0.76, 0.9], [0.18, 0.5, 0.78, 0.92]];
/** Ce qu'un corps change d'allure pendant sa course d'élan (m/s², humain puis IA) ; ce qu'il tourne (rad/s, et un peu d'avance). */
const POUSSEE = [13, 11], TOURNE = [6.2, 0.35], DOS = 100 * DEG;
const nouveau = () => ({ type: '', c: 1, pied: 0, T: 0, saut: 0, hb: 0, hc: 0, ouvre: 0, bx: 0, by: 0, bz: 0, qx: 0, qz: 0, x: 0, z: 0, delta: 0, vi: 0, k: Infinity, ok: false });
const bon = nouveau();

/** La hauteur que gagne la tête d'une tête sautée, et le temps qu'il lui faut pour y monter : le contact tombe juste avant le sommet. */
const DEBOUT = 1.72;
const monteTete = (y) => { const dh = clamp(y - DEBOUT, 0.1, 0.62); return { dh, ta: Math.sqrt((2 * dh) / G) }; };

/**
 * (23/12) De quoi ses jambes ont besoin pour être à (dx, dz) d'ici dans T s, en y arrivant à une allure d'où le geste se fait : 1, il y est
 * tout juste ; au-delà, il n'y sera pas. Il court, puis freine. (Avant, on lui prêtait 5,4 m/s tout du long : quinze centres sur
 * cent, il visait une volée loin derrière lui, courait avec la balle à côté de lui, et n'y arrivait jamais.)
 */
const COURT = 5, REAGIT = 0.1;
function course(dx, dz, v0x, v0z, T, vite, freine) {
  const L = hypot(dx, dz); if (L < 0.12) return 0;
  const ux = dx / L, uz = dz / L, v0 = v0x * ux + v0z * uz, t = Math.max(0.05, T - REAGIT);
  const ve = Math.min(6, uz > 0.05 ? vite[0] / uz : uz < -0.05 ? Math.max(0.4, vite[1]) / -uz : 6, Math.abs(ux) > 0.05 ? vite[2] / Math.abs(ux) : 6);
  let v = (t + v0 / COURT + ve / freine) / (1 / COURT + 1 / freine), d;
  if (v <= ve) { v = v0 + COURT * t; d = 0.5 * (v0 + v) * t; } else { v = Math.min(v, 7); d = (v * v - v0 * v0) / (2 * COURT) + (v * v - ve * ve) / (2 * freine); }
  return d <= 0.02 ? 9 : L / d;
}

/**
 * (24/12) Quelqu'un dans sa jambe ? De l'axe du plus gênant à la jambe qui passe, de son corps (x, z) à la balle et un peu au-delà, dans
 * T s. (Mesuré : une reprise du pied sur trois traversait un adversaire. Il y va plutôt de la tête, ou d'un autre côté.)
 */
const SUIT = 0.3, GENE = [0.28, 0.62];
function degage(j, autour, T, x, z, bx, bz) {
  const dx = bx - x, dz = bz - z, l = hypot(dx, dz) || 1, t = Math.min(T, 0.4); let d = 9;
  for (const o of autour) {
    if (o === j || o.absent) continue;
    const ex = o.p.x + o.v.x * t - x, ez = o.p.z + o.v.z * t - z, u = clamp((ex * dx + ez * dz) / l, 0, l + SUIT);
    d = Math.min(d, hypot(ex - (dx / l) * u, ez - (dz / l) * u));
  }
  return d;
}

/**
 * La meilleure reprise de cette balle : le geste, le côté, l'instant (T, dans combien de temps), le cap du corps, l'endroit où il doit
 * être. o : { humain, envie (0 à 1 : son humeur, tirée une fois par balle), avant (son idée d'il y a un instant), t (l'heure), force (un
 * type imposé), tMin, tMax (24/12 : au plus tôt, au plus tard ; avant qu'un autre ne la prenne, ou en même temps que lui), autour (24/12 :
 * les joueurs du match : on ne lance pas la jambe dans le corps d'un autre) }.
 * ok : il part maintenant ; sinon, qu'il aille en (x, z), tourné vers hc. null : elle ne passera pas à sa portée.
 */
export function choisirReprise(j, V, cible, spec, o) {
  const tir = spec.type === 'frappe' || spec.type === 'finesse' || spec.type === 'lobFrappe' || spec.type === 'exterieur';
  const peut = o.force ? [o.force] : spec.acro ? ACRO : tir ? TOUT : PASSE, s0 = hypot(j.v.x, j.v.z), pousse = POUSSEE[o.humain ? 0 : 1];
  // son humeur de l'instant : l'acrobate, le tireur de volées, ou celui qui y va de la tête (posé, en sautant, en plongeant) ; un humain
  // tente plus. Elle ne fait que départager : la balle, d'abord, dit ce qui est possible
  const e = o.envie, H0 = HUMEURS[o.humain ? 0 : 1];
  const GOUT = { volee: 0, voleeCote: 0, ciseau: 0, retourne: 0, tete: 0, teteSautee: 0, tetePlongeante: 0 };
  if (spec.acro || e < H0[0]) { GOUT.ciseau = GOUT.retourne = 0.9; if (spec.acro) GOUT.volee = -1.5; } else if (e < H0[1]) GOUT.volee = GOUT.voleeCote = 0.5;
  else if (e < H0[2]) GOUT.tete = GOUT.teteSautee = GOUT.tetePlongeante = 0.35; else if (e < H0[3]) GOUT.teteSautee = 0.9; else GOUT.tetePlongeante = 1;
  bon.k = Infinity;
  const tMin = o.tMin ?? 0, tMax = o.tMax ?? 9;
  for (let i = V.i + 9; i < V.n - 1; i += 2) {
    const T = (i - V.i) * H, y = V.y[i];
    if (T < tMin) continue; if (T > tMax) break;
    if (y < 0.34 || y > 2.36) continue;
    const bx = V.x[i], bz = V.z[i], loin = hypot(bx - j.p.x, bz - j.p.z);
    if (loin > 1.1 + 6.6 * T) continue;
    // d'où elle vient, et vers où il l'envoie
    const vx = (V.x[i + 1] - V.x[i - 1]) / (2 * H), vz = (V.z[i + 1] - V.z[i - 1]) / (2 * H), vi = hypot(vx, vz);
    const hb = atan2(cible.x - bx, cible.z - bz), d0 = vi > 0.6 ? enrouler(atan2(-vx, -vz) - hb) : 0;
    for (let q = 0; q < peut.length; q++) {
      const F = REPRISES[peut[q]];
      if (y < F.y[0] || y > F.y[2] || T < F.T[0]) continue;
      const tete = !F.ouvre, saute = F.nom === 'teteSautee' ? 0.94 * monteTete(y).ta : F.saut;
      if (T < saute + 0.1) continue;
      for (let c = 1; c > -2; c -= 2) {
        const d = c * d0; // (d'où elle vient, vu de lui face au but : > 0, du côté S)
        let A0, A1, Am;
        if (tete) {
          if (d < 0) continue; // (S : le côté d'où elle vient)
          // (le front se tourne à mi-chemin entre d'où elle vient et où elle part ; le corps en fait un peu plus de la moitié, le cou le reste)
          const an = atan2(0.7 * vi * sin(d), 11 + 0.7 * vi * cos(d)); Am = 0.6 * an; A0 = Am - 0.3; A1 = Am + 0.3;
        } else { A0 = F.ouvre[0]; Am = F.ouvre[1]; A1 = F.ouvre[2]; }
        const ho = c * enrouler(j.cap - hb), hp = tete ? ho : F.nom === 'retourne' && ho < 0 ? ho + 2 * Math.PI : ho;
        for (let w = 0; w < 2; w++) {
          const A = w ? Am : clamp(hp, A0, A1); if (w && Math.abs(A - clamp(hp, A0, A1)) < 0.1) break;
          const hc = enrouler(hb + c * A), sh = sin(hc), ch = cos(hc), rot = Math.abs(enrouler(hc - j.cap)), tour = TOURNE[0] * T + TOURNE[1];
          if (rot > tour || (F.nom === 'retourne' && rot > DOS)) continue; // (23/12 : le retourné part dos au but ; personne ne se retourne pour en faire un)
          const vu = Math.max(0, Math.abs(enrouler(d - A)) - 1.5) / 0.55; if (vu > 1.6) continue; // (il ne reprend pas une balle qu'il ne voit pas venir)
          // où son corps sera s'il ne force pas, et ce qui lui manque
          const Tg = T - saute, long = T > F.T[2], ex = bx - j.p.x, ez = bz - j.p.z;
          const nx = c * (ex * ch - ez * sh), nz = ex * sh + ez * ch, v0x = c * (j.v.x * ch - j.v.z * sh), v0z = j.v.x * sh + j.v.z * ch;
          const lx = v0x * Math.min(T, 0.5), lz = v0z * Math.min(T, 0.5);
          const iz = F.ici[1] - (F.bas ? F.bas * clamp((F.y[1] - y) / (F.y[1] - F.y[0]), 0, 1) : 0);
          const qx = clamp(nx - lx, F.ici[0] - F.jeu[0], F.ici[0] + F.jeu[0]), qz = clamp(nz - lz, iz - F.jeu[1], iz + F.jeu[1]);
          const v1x = (2 * (nx - qx) - v0x * Tg) / (Tg + 2 * saute), v1z = (2 * (nz - qz) - v0z * Tg) / (Tg + 2 * saute);
          let a;
          if (long) { a = course(nx - qx, nz - qz, v0x, v0z, T, F.vite, pousse); if (a > 1) continue; }
          else {
            a = hypot(v1x - v0x, v1z - v0z) / (pousse * Tg + 0.4); if (a > 1) continue;
            if (v1z > F.vite[0] || v1z < -F.vite[1] || Math.abs(v1x) > F.vite[2]) { if (T <= F.T[1] + 0.02) continue; a += 0.5; }
          }
          // (se jeter demande de l'élan)
          if (F.elan && (long ? s0 : v1z) < F.elan) { if (!long && T <= F.T[1] + 0.02) continue; a += 0.4; }
          const hy = y > F.y[1] ? (y - F.y[1]) / (F.y[2] - F.y[1]) : (F.y[1] - y) / (F.y[1] - F.y[0]), ux = (qx - F.ici[0]) / F.jeu[0], uz = (qz - iz) / F.jeu[1];
          let k = F.base + 0.9 * hy * hy + 1.3 * a * a + 0.7 * (rot / tour) * (rot / tour) + vu * vu + 0.12 * (ux * ux + uz * uz);
          k += T < F.T[1] ? 1.2 * ((F.T[1] - T) / (F.T[1] - F.T[0])) * ((F.T[1] - T) / (F.T[1] - F.T[0])) : 1.1 * (T - F.T[1]);
          // (elle vient de l'autre côté : elle lui passe devant avant d'arriver à ce pied)
          if (!tete && d < 0) k += 0.35;
          k -= GOUT[F.nom];
          // (il garde son idée : le même geste, au même endroit du vol)
          if (o.avant && o.avant.type === F.nom && o.avant.c === c) k -= 0.2 + 0.3 * Math.max(0, 1 - Math.abs(o.t + T - o.avant.t) / 0.12);
          if (k >= bon.k) continue;
          const px = bx - sh * qz - ch * c * qx, pz = bz - ch * qz + sh * c * qx;
          if (!tete && o.autour) {
            const libre = degage(j, o.autour, T, px, pz, bx, bz);
            if (libre < GENE[0] && !o.humain) continue;
            k += (o.humain ? 0.7 : 1.4) * clamp((GENE[1] - libre) / (GENE[1] - GENE[0]), 0, 1); if (k >= bon.k) continue;
          }
          bon.k = k; bon.type = F.nom; bon.c = c; bon.pied = tete ? 'tete' : c > 0 ? 0 : 1; bon.T = T; bon.saut = saute; bon.hb = hb; bon.hc = hc; bon.ouvre = A;
          bon.bx = bx; bon.by = y; bon.bz = bz; bon.qx = qx; bon.qz = qz; bon.delta = d; bon.vi = vi;
          bon.x = px; bon.z = pz;
          bon.ok = T <= F.T[1] + 0.02;
        }
      }
    }
  }
  return bon.k < Infinity ? bon : null;
}

/**
 * Aucune reprise ne tombe bien : là où il doit courir pour être sous la balle quand elle redescend à sa hauteur (out : x, z, t). Le
 * premier point de son vol qu'il peut rejoindre, ou le plus proche d'y arriver.
 */
export function rejoindreVol(j, V, out) {
  let mieux = Infinity;
  out.x = V.x[V.i]; out.z = V.z[V.i]; out.t = 0.3;
  for (let i = V.i + 6; i < V.n; i += 3) {
    const T = (i - V.i) * H, manque = hypot(V.x[i] - j.p.x, V.z[i] - j.p.z) - 0.5 - 5.5 * T, k = Math.max(0, manque) + (V.y[i] > 1.9 ? 2 + V.y[i] : 0) + 0.02 * T;
    if (k < mieux) { mieux = k; out.x = V.x[i]; out.z = V.z[i]; out.t = T; }
  }
  return out;
}

const e0 = { x: 0, z: 0 }, e1 = { x: 0, z: 0, cap: 0 };
/** Du monde au repère du geste (x vers S, z devant, au cap h). */
function vers(c, h, x, z, out) { const s = sin(h), k = cos(h); out.x = c * (k * x - s * z); out.z = s * x + k * z; return out; }
const doux = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * La hauteur du bassin (le milieu des hanches, m) pendant le geste : [t, h, x, z], comme la fiche du tacle glissé. En l'air, une
 * vraie parabole. Renvoie aussi quand il retombe (retombe, s après le contact ; 0 : il n'a pas quitté l'herbe).
 */
function hauteurs(F, C) {
  const { T, by: y, saut } = C, K = [[0, 0.86, 0, 0]];
  if (F.nom === 'volee') { K.push([T - 0.11, 0.8, -0.01, 0], [T, clamp(0.84 + 0.14 * (y - 0.6), 0.8, 0.88), -0.02, 0], [T + 0.1, 0.89, -0.02, 0.02], [T + 0.3, 0.875, 0, 0]); return { K, retombe: 0 }; }
  if (F.nom === 'voleeCote') { K.push([T - 0.15, 0.795, 0, 0], [T, 0.87, -0.02, 0], [T + 0.1, 0.89, -0.02, 0.02], [T + 0.38, 0.875, 0, 0]); return { K, retombe: 0 }; }
  if (F.nom === 'tete') {
    const h = clamp(0.875 + 0.82 * (y - 1.66), 0.67, 0.91);
    K.push([T - 0.13, Math.min(0.83, h - 0.045), 0, -0.05], [T, h, 0, 0.03], [T + 0.13, 0.5 * (h + 0.86), 0, 0.05], [T + 0.3, 0.87, 0, 0]);
    return { K, retombe: 0 };
  }
  // il saute : l'appel (il s'accroupit, puis se détend), le vol, la retombée
  let hd, hc, bas, sol; // hanches au départ du sol, au contact, quand il touche l'herbe, puis au repos
  if (F.nom === 'teteSautee') { const M = monteTete(y); hd = 0.95; hc = hd + G * M.ta * saut - 0.5 * G * saut * saut; bas = 0.84; sol = 0.76; }
  else if (F.nom === 'ciseau') { hd = 0.92; hc = clamp(y - 0.18, 0.84, 1.16); bas = 0.24; sol = 0.175; }
  else if (F.nom === 'retourne') { hd = 0.88; hc = clamp(y - 0.69, 0.7, 1.12); bas = 0.27; sol = 0.19; }
  else { hd = 0.7; hc = clamp(y - 0.34, 0.24, 0.9); bas = 0.17; sol = 0.13; }
  const vz = (hc - hd + 0.5 * G * saut * saut) / saut, to = T - saut, tl = (vz + Math.sqrt(Math.max(0, vz * vz + 2 * G * (hd - bas)))) / G;
  const creux = F.nom === 'tetePlongeante' ? 0.66 : F.nom === 'teteSautee' ? 0.78 : 0.76;
  K.push([Math.max(0.03, to - 0.13), creux, 0, 0]);
  for (let u = 0; u < tl - 0.02; u += 0.035) K.push([to + u, hd + vz * u - 0.5 * G * u * u, 0, 0]);
  K.push([to + tl, bas, 0, 0]);
  if (F.chute) K.push([to + tl + 0.09, sol, 0, 0], [to + tl + 0.8, sol, 0, 0]);
  else K.push([to + tl + 0.09, sol, 0, 0], [to + tl + 0.26, 0.87, 0, 0]);
  return { K, retombe: tl - saut };
}

/**
 * À plat ventre, il se relève : les mains poussent, la poitrine monte, le genou S vient dessous, il se redresse sur cette jambe et
 * l'autre repart devant. (Même fiche que les relevés du tacle glissé, tacles.js, et les deux mains : [x, z, quand elle quitte l'herbe].)
 */
const DU_VENTRE = {
  duree: 0.98, debout: 0.78, vitesse: [[0, 1], [0.12, 0]], plante: { S: [0.4, 0.98], O: [0.12, 0.54] }, mains: { S: [0.3, 0.52, 0.4], O: [-0.3, 0.52, 0.46] }, phase: 0.74,
  bassin: [[0, 0.13, 0, 0], [0.15, 0.18, 0, -0.02], [0.3, 0.34, 0, -0.1], [0.42, 0.44, 0, -0.12], [0.58, 0.61, 0, -0.07], [0.78, 0.81, 0, 0], [0.98, 0.875, 0, 0.02]],
  hanches: [[0, 0, 90, 0], [0.15, 0, 84, 2], [0.3, -4, 78, 4], [0.42, -8, 68, 4], [0.58, -8, 44, 2], [0.78, -2, 22, 0], [0.98, 4, 10, 0]],
  thorax: [[0, 0, 84, 0], [0.15, 0, 62, 0], [0.3, 4, 64, -2], [0.42, 6, 66, -3], [0.58, 4, 48, -2], [0.78, 0, 27, 0], [0.98, -4, 13, 0]],
  tete: [[0, 0, 40, 0], [0.15, 0, 26, 0], [0.42, 0, 40, 0], [0.7, 0, 20, 0], [0.98, 0, 9, 0]],
  S: [[0, 0.1, 0.075, -0.78], [0.13, 0.12, 0.11, -0.74], [0.27, 0.2, 0.2, -0.36], [0.4, 0.14, 0.11, 0], [0.98, 0.14, 0.11, 0]],
  piedS: [[0, 6, 164, 0], [0.13, 6, 122, 0], [0.27, 12, 56, 0], [0.4, 10, 0, 0]],
  genouS: [[0, 0.1, -1, 0.15], [0.14, 0.6, -0.6, 0.5], [0.27, 0.9, 0.1, 0.8], [0.44, 0.35, 0.4, 1], [0.7, 0.1, 0.2, 1]],
  O: [[0, -0.1, 0.075, -0.78], [0.12, -0.1, 0.16, -0.72], [0.54, -0.1, 0.19, -0.7], [0.68, -0.1, 0.3, -0.38], [0.84, -0.1, 0.2, 0.08], [0.98, -0.09, 0.12, 0.28]],
  piedO: [[0, -6, 164, 0], [0.12, -4, 84, 0], [0.42, -2, 70, 0], [0.54, 0, 74, 0], [0.68, 0, 58, 0], [0.86, 0, 6, 0], [0.98, 0, -6, 0]],
  genouO: [[0, -0.1, -1, 0.15], [0.2, -0.35, -0.8, 0.6], [0.5, -0.1, -0.5, 1], [0.7, 0, 0, 1]],
  brasS: [[0, 48, 112, 84, 10], [0.42, 34, 70, 40, 10], [0.6, 30, 34, 62, 18], [0.78, 28, 24, 78, 22], [0.98, 28, 14, 82, 22]],
  brasO: [[0, 48, 114, 84, 10], [0.46, 36, 74, 40, 10], [0.64, 32, 18, 60, 16], [0.8, 30, -20, 74, 20], [0.98, 28, -14, 82, 22]],
};

/** Ce que l'herbe freine un corps qui glisse (m/s²). */
const GLISSADE = 5.5;

/** La fiche et le trajet de la reprise choisie : les données du geste, comme un coup de pied au sol (frappes.js, tracerTir). */
export function tracerReprise(j, C, spec) {
  const F = REPRISES[C.type], { T, c, hc, saut } = C, { K, retombe } = hauteurs(F, C), Tg = T - saut;
  vers(c, hc, j.v.x, j.v.z, e0); const v0x = e0.x, v0z = e0.z;
  vers(c, hc, C.bx - j.p.x, C.bz - j.p.z, e0); const gx = e0.x - C.qx, gz = e0.z - C.qz; // (là où son corps doit être au contact)
  const v1x = (2 * gx - v0x * Tg) / (Tg + 2 * saut), v1z = (2 * gz - v0z * Tg) / (Tg + 2 * saut), v1 = hypot(v1x, v1z);
  // (au sol, il glisse jusqu'à l'arrêt : plus il allait vite, plus c'est long)
  const duree = T + retombe + (F.chute ? Math.max(0.8, v1 / GLISSADE + 0.05) : F.apres[0]), n = Math.round(duree / PAS);
  const P = { n, out: 0, s0: hypot(j.v.x, j.v.z), x: new Float64Array(n + 1), z: new Float64Array(n + 1), cap: new Float64Array(n + 1) };
  // (debout, il repart vers son stick, un peu ; au sol, il glisse et s'arrête)
  const it = j.int, pousse = it && (it.allure ?? 0) > 0.3 && (it.dx || it.dz), a1 = v1 > 0.3 ? atan2(v1x, v1z) : 0;
  const a2 = F.chute ? a1 : a1 + clamp(enrouler((pousse ? c * enrouler(atan2(it.dx, it.dz) - hc) : 0.5 * a1) - a1), -0.6, 0.6) * 0.7;
  const v2 = F.chute ? 0 : clamp(v1, 0.35, 6) * F.apres[1], v2x = sin(a2) * v2, v2z = cos(a2) * v2;
  const cap0 = c * enrouler(j.cap - hc), sol = T + retombe, tc = 0.88 * (saut ? Tg + 0.35 * saut : T);
  let x = 0, z = 0;
  for (let i = 0; i <= n; i++) {
    const t = i * PAS, tm = t + PAS / 2;
    P.x[i] = x; P.z[i] = z;
    P.cap[i] = t < T ? cap0 * (1 - doux(t / tc)) : F.tourne * doux((t - T + 0.03) / (Math.max(retombe, 0.2) + 0.1));
    const u = doux(tm / Tg); let vx = v0x + (v1x - v0x) * u, vz = v0z + (v1z - v0z) * u;
    if (F.chute) { if (tm > sol) { const r = Math.max(0, 1 - (GLISSADE * (tm - sol)) / Math.max(0.1, v1)); vx *= r; vz *= r; } }
    else if (tm > sol) { const w = doux((tm - sol) / F.apres[0]); vx += (v2x - v1x) * w; vz += (v2z - v1z) * w; }
    x += vx * PAS; z += vz * PAS;
  }
  auPlan(P, T, e1); corriger(P, 0, T, gx - e1.x, gz - e1.z);
  return {
    rep: C.type, nom: C.type, spec, pied: C.pied, c, x0: j.p.x, z0: j.p.z, h0: hc, dcap: 0, out: 0, s0: P.s0, plan: P,
    T, saut, retombe, tombe: F.chute ? sol : null, duree, hb: C.hb, delta: C.delta, vi: C.vi,
    // (la balle au contact, vue du corps : le rendu y mène le pied, ou le front)
    ici: [C.qx, C.by, C.qz], ici0: [C.qx, C.by, C.qz], vT: v1, bouge: 0, relu: 0,
    // (ce que le corps lit : la hauteur du bassin, la foulée où il reprend sa course, et comment il se relève : sur la hanche, comme
    // après un tacle glissé ; sur le ventre, après une tête plongeante)
    F: {
      rep: C.type, T, duree, bassin: K, touches: [], appuis: {}, fin: { pied: 'S', phase: 0.9 },
      phase: F.chute ? null : [[0, 0], [T, 0.66], [duree, estTete(F.nom) ? 0.93 : 0.87]],
      ...(!F.chute ? null : F.nom === 'tetePlongeante' ? { vif: DU_VENTRE, lent: DU_VENTRE } : { vif: GLISSE.vif, lent: GLISSE.lent, main: GLISSE.main }),
    },
  };
}

/**
 * En route : où sera la balle au contact, vue de lui (le vol relu de temps en temps, et dès qu'on la touche). Son corps se recale un peu
 * tant que ses pieds sont au sol ; le reste, c'est la jambe ou la tête qui va le chercher. Renvoie ce qui manquera (m, 0 : il y est).
 */
export function recalerReprise(j, g, b) {
  const D = g.donnees, F = REPRISES[D.nom], reste = D.T - g.t;
  // (24/12 : il saute avec un autre, qui l'a touchée le premier : il finit son saut là où elle était)
  if (D.dispute != null && b.dernierT > D.t0) { /* elle n'est plus là */ }
  else if (reste > PAS * 0.5 && (--D.relu < 0 || D.touche !== b.dernierT)) {
    D.relu = 6; D.touche = b.dernierT;
    const r = predire(b, (q, t) => t >= reste - PAS * 0.5, reste + PAS); if (r) { D.bx = r.p.x; D.by = r.p.y; D.bz = r.p.z; }
  } else if (reste <= PAS * 0.5) { D.bx = b.p.x; D.by = b.p.y; D.bz = b.p.z; }
  auPlan(D.plan, g.t, e1); const px = e1.x, pz = e1.z; auPlan(D.plan, D.T, e1);
  vers(D.c, D.h0, D.bx - j.p.x, D.bz - j.p.z, e0); e0.x -= e1.x - px; e0.z -= e1.z - pz;
  const I = D.ici, O = D.ici0, auSol = reste - D.saut;
  let ex = e0.x - clamp(e0.x, O[0] - 0.03, O[0] + 0.03), ez = e0.z - clamp(e0.z, O[2] - 0.03, O[2] + 0.03);
  const e = hypot(ex, ez), max = Math.min(1.6 * auSol * auSol + 0.02 * auSol, 0.3 - D.bouge);
  if (e > 0.01 && auSol > 0.04 && max > 0) {
    const k = Math.min(1, max / e); ex *= k; ez *= k; D.bouge += e * k;
    corriger(D.plan, g.t, D.T - 0.4 * D.saut, ex, ez); e0.x -= ex; e0.z -= ez;
  }
  I[0] = e0.x; I[1] = D.by; I[2] = e0.z;
  return Math.max(0, hypot(I[0] - O[0], I[1] - O[1], I[2] - O[2]) - F.prise);
}

