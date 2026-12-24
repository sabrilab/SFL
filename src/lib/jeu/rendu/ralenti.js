// Le ralenti du but en plusieurs angles (bola-app#26, lot 4). Sans three ni DOM : le banc (tools/jeu-banc.ts) le
// fait tourner contre la vraie simulation.
//
// LA RÈGLE : le ralenti ne fait JAMAIS avancer la simulation. Il relit un tampon de ce que l'écran a montré (les corps
// posés : chaque os, la racine, le ballon), enregistré à 30 images par seconde de temps de jeu sur les 4,6 dernières
// secondes. Pendant la lecture, match.js ne fait plus aucun pas (simGelee) ; le match reprend ensuite exactement où il
// était, au pas près (même empreinte qu'un match sans ralenti : contrôlé par le banc).
//
// Le tampon (creerTampon) est générique : une image = `taille` nombres, décrits par `genres` (0 : valeur interpolée en
// ligne droite ; 1 : début d'un quaternion, interpolé sur la sphère ; 2 : angle, interpolé par le plus court chemin ;
// 3 : drapeau, celui de l'image la plus proche). match.js y écrit les os ; le banc, ce qu'il veut.
//
// Le metteur en scène (creerRalenti) : un but arme le ralenti ; le tampon se fige 0,95 s après la ligne (le filet qui
// bouge, le buteur qui part) ; quand la fête a été vue (phase « but » presque finie), match.js lance la lecture :
//   1. dans le but, tout contre le filet du fond, la balle qui arrive sur la caméra : de 2,2 s avant le but à 0,6 s
//      après, à 0,6× ;
//   2. au ras du gazon, de côté, à mi-chemin du buteur et du but : de 1,0 s avant à 0,4 s après, à 0,4× ;
//   3. du cube, à la verticale : de 0,8 s avant à 0,5 s après, à 0,5× ;
// un fondu au noir de 0,18 s entre deux plans (par l'exposition : aucune passe de plus). Un toucher, A / ✕, Entrée ou
// Espace passe le ralenti. Mouvement réduit : jamais de ralenti (ni de plan qui bouge).
// (15/12) des variantes d'un but à l'autre (célébration en gros plan, plan aérien) ; (17/12) le plan de la frappe,
// derrière l'épaule du buteur, et le gros plan qui tourne autour de lui : VARIANTES_RALENTI ci-dessous. (22/12) en salle, le
// plan aérien passe sous la charpente (info.plafond : la hauteur libre) ; le gros plan reste sur la pelouse ; chaque plan dit
// ce qui est net (c.net, en m ; 0 : tout), l'arrière-plan se floute derrière (rendu/image.js, flou). (22/12) Un but d'une volée, d'un
// ciseau, d'un retourné ou d'une tête commence par le geste, filmé de tout près : planGeste. (23/12, Bola : « le flou d'optique, il est trop
// puissant, donc ça fait pas réaliste ») c.flou : ce que cette optique-là floute, comme les caméras d'un match : un peu derrière un visage,
// presque rien derrière une action, où l'on veut voir le but et les autres joueurs. (23/12) La fête se voit maintenant en direct, d'une caméra
// qui attend le buteur (rendu/camera.js) : le ralenti ne la montre plus, deux angles du but, et on rejoue. (24/12) Un plan bouché par un corps
// contre l'objectif laisse la place à un autre (degagerPlans).
import { ecartPelouse } from './camera.js';

const RAD = Math.PI / 180;

export const PLANS_RALENTI = [
  { nom: 'derriere', de: -2.2, a: 0.6, vitesse: 0.6 },
  { nom: 'rasant', de: -1.0, a: 0.4, vitesse: 0.4 },
  { nom: 'cube', de: -0.8, a: 0.5, vitesse: 0.5 },
];
// (15/12, Sabri : « change de plan parfois : à la fin, la célébration du mec en gros plan ; un plan de très loin, un plan
// aérien ») deux plans de plus, et des variantes qui tournent d'un but à l'autre (deux plans par but depuis le 23/12)
export const PLAN_CELEBRATION = { nom: 'celebration', de: 0.2, a: 1.4, vitesse: 0.5 };
export const PLAN_AERIEN = { nom: 'aerien', de: -2.0, a: 0.5, vitesse: 0.55 };
// (17/12, Sabri : « améliore aussi les cinématiques d'après-but ») le plan de la frappe, comme le contrechamp de la télé :
// derrière l'épaule du buteur, bas, la caméra qui glisse doucement de côté pendant que la balle part vers le but ; la
// célébration tourne lentement autour du buteur en se rapprochant. Le premier but du match a la liste la plus riche.
export const PLAN_FRAPPE = { nom: 'frappe', de: -1.6, a: 0.2, vitesse: 0.45 };
export const VARIANTES_RALENTI = [
  [PLAN_FRAPPE, PLANS_RALENTI[0]],
  [PLAN_AERIEN, PLANS_RALENTI[1]],
  [PLANS_RALENTI[0], PLANS_RALENTI[2]],
  [PLAN_FRAPPE, PLAN_AERIEN],
  [PLANS_RALENTI[1], PLANS_RALENTI[0]],
];
/**
 * (22/12, Bola : « une belle reprise de volée, ou bien un ciseau ») Le but d'une balle reprise en l'air : le geste d'abord, de tout près,
 * au ralenti ; puis le but. G : info.geste, { t : le contact, en s après le but (négatif) ; hb : vers où il l'envoie ; vient : d'où elle
 * arrivait (rad) ; c : de quel côté est son pied (±1) ; sol : il finit au sol }.
 */
export const planGeste = (G) => ({ nom: 'geste', de: G.t - 0.6, a: G.t + 0.55, vitesse: 0.36 });
/** Le flou de l'arrière-plan de chaque plan : le rayon d'un point à l'infini, en part de la hauteur de l'image. */
export const FLOU_PLAN = { celebration: 0.0048, geste: 0.0036, frappe: 0.0018, rasant: 0.0018 };
// (23/12 : 60 images par seconde, 30 avant ; entre deux images à 1/30 s, le pied d'une frappe parcourt 60 cm, il passait à côté du ballon)
export const RALENTI = { duree: 4.6, frequence: 60, apres: 0.95, fondu: 0.18 };

// ─────────────────────────── le tampon ───────────────────────────
export function creerTampon(taille, genres, { duree = RALENTI.duree, frequence = RALENTI.frequence } = {}) {
  const cap = Math.ceil(duree * frequence) + 2;
  return { taille, genres, cap, frequence, data: new Float32Array(cap * taille), t: new Float64Array(cap), debut: 0, n: 0, fige: false };
}
export function viderTampon(T) { T.debut = 0; T.n = 0; T.fige = false; }
const idx = (T, k) => (T.debut + k) % T.cap;
export const tempsDebut = (T) => (T.n ? T.t[idx(T, 0)] : NaN);
export const tempsFin = (T) => (T.n ? T.t[idx(T, T.n - 1)] : NaN);

/**
 * Une image au temps de jeu t, si 1/frequence s'est écoulé depuis la dernière (un temps qui recule vide le tampon :
 * un nouveau match). ecrire(data, debut) remplit les `taille` nombres. Renvoie true si l'image a été prise.
 */
export function enregistrer(T, t, ecrire) {
  if (T.fige) return false;
  if (T.n && t < tempsFin(T) - 1e-6) viderTampon(T);
  if (T.n && t - tempsFin(T) < 0.85 / T.frequence) return false; // (0,85 : à 60 images par seconde, l'écran bat à peine plus vite que nous)
  let k;
  if (T.n < T.cap) { k = idx(T, T.n); T.n++; } else { k = T.debut; T.debut = (T.debut + 1) % T.cap; }
  T.t[k] = t;
  ecrire(T.data, k * T.taille);
  return true;
}

/** L'image au temps t (bornée au tampon), interpolée, écrite dans out (Float32Array de `taille`). */
export function lireTampon(T, t, out) {
  if (!T.n) return false;
  let i0 = 0;
  if (t <= tempsDebut(T)) { out.set(T.data.subarray(idx(T, 0) * T.taille, idx(T, 0) * T.taille + T.taille)); return true; }
  if (t >= tempsFin(T)) { const k = idx(T, T.n - 1); out.set(T.data.subarray(k * T.taille, k * T.taille + T.taille)); return true; }
  // (recherche par dichotomie : le tampon est trié)
  let lo = 0, hi = T.n - 1;
  while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (T.t[idx(T, mi)] <= t) lo = mi; else hi = mi; }
  i0 = lo;
  const a = idx(T, i0), b = idx(T, i0 + 1), ta = T.t[a], tb = T.t[b];
  const u = tb > ta ? (t - ta) / (tb - ta) : 0;
  const A = a * T.taille, B = b * T.taille, D = T.data, G = T.genres;
  for (let i = 0; i < T.taille; i++) {
    const g = G[i];
    if (g === 1) {
      // quaternion : nlerp par le plus court chemin (deux images à 1/30 s : l'écart est petit)
      let bx = D[B + i], by = D[B + i + 1], bz = D[B + i + 2], bw = D[B + i + 3];
      const ax = D[A + i], ay = D[A + i + 1], az = D[A + i + 2], aw = D[A + i + 3];
      if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
      let x = ax + (bx - ax) * u, y = ay + (by - ay) * u, z = az + (bz - az) * u, w = aw + (bw - aw) * u;
      const l = Math.hypot(x, y, z, w) || 1;
      out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l; out[i + 3] = w / l;
      i += 3;
    } else if (g === 2) {
      let d = D[B + i] - D[A + i];
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      out[i] = D[A + i] + d * u;
    } else if (g === 3) out[i] = u < 0.5 ? D[A + i] : D[B + i];
    else out[i] = D[A + i] + (D[B + i] - D[A + i]) * u;
  }
  return true;
}

// ─────────────────────────── le metteur en scène ───────────────────────────
/**
 * etat : 'direct' (rien) → 'arme' (un but : le tampon enregistre encore 0,9 s) → 'pret' (tampon figé) → 'lecture'
 * → 'direct'. reduit : jamais de ralenti.
 */
export function creerRalenti({ reduit = false, plans = null, variantes = VARIANTES_RALENTI } = {}) {
  // plans : une liste imposée (le banc) ; sinon les variantes, l'une après l'autre
  return { reduit, plans: plans ?? variantes[0], variantes: plans ? null : variantes, n: 0, etat: 'direct', tBut: 0, info: null, plan: -1, tPlan: 0, lu: 0, fondu: 0, passe: false };
}

/** Un but au temps de jeu t (info : qui, d'où, vers quel but ; pour les plans). */
export function armerRalenti(R, t, info) {
  if (R.reduit) return false;
  R.etat = 'arme'; R.tBut = t; R.info = info; R.plan = -1;
  if (R.variantes) {
    const n = R.n++, G = info?.geste;
    R.plans = G ? [planGeste(G), n % 2 ? PLAN_AERIEN : PLANS_RALENTI[0]] : R.variantes[n % R.variantes.length];
  }
  return true;
}

/** À chaque image du direct : fige le tampon quand il a assez d'après-but. */
export function suivreRalenti(R, T, t) {
  if (R.etat === 'arme' && t >= R.tBut + RALENTI.apres) { T.fige = true; R.etat = 'pret'; }
}

/** Les plans réellement jouables (bornés au tampon), avec leurs durées à l'écran. */
export function plansJouables(R, T) {
  const d = tempsDebut(T), f = tempsFin(T), out = [];
  for (const p of R.plans) {
    const de = Math.max(d, R.tBut + p.de), a = Math.min(f, R.tBut + p.a);
    if (a - de > 0.25) out.push({ ...p, de, a, ecran: (a - de) / p.vitesse });
  }
  return out;
}

/** La lecture commence (le tampon doit être prêt). Renvoie false s'il n'y a rien à montrer. */
export function lancerRalenti(R, T) {
  if (R.etat !== 'pret') return false;
  R.liste = plansJouables(R, T);
  if (!R.liste.length) { R.etat = 'direct'; T.fige = false; return false; }
  R.etat = 'lecture'; R.plan = 0; R.tPlan = 0; R.lu = 0; R.passe = false;
  return true;
}

/** La simulation est-elle gelée ? (pendant la lecture, et seulement) */
export const simGelee = (R) => R.etat === 'lecture';

/** Passer : la lecture s'arrête à l'image suivante (fondu de sortie court). */
export function passerRalenti(R) { if (R.etat === 'lecture') R.passe = true; }

/**
 * Une image de lecture, dtReel en secondes réelles. Renvoie { plan, t (temps de jeu à montrer), noir (0..1, le fondu
 * entre deux plans), fini } ; fini : le direct reprend (R.etat = 'direct', tampon libéré).
 */
export function avancerRalenti(R, T, dtReel, out = {}) {
  out.fini = false;
  if (R.etat !== 'lecture') { out.fini = true; return out; }
  if (R.passe) { R.etat = 'direct'; T.fige = false; out.fini = true; out.noir = 0; return out; }
  R.tPlan += dtReel; R.lu += dtReel;
  let p = R.liste[R.plan];
  if (R.tPlan >= p.ecran) {
    R.plan++; R.tPlan = 0;
    if (R.plan >= R.liste.length) { R.etat = 'direct'; T.fige = false; out.fini = true; out.noir = 0; return out; }
    p = R.liste[R.plan];
  }
  const F = RALENTI.fondu;
  const avant = R.plan > 0 ? Math.max(0, 1 - R.tPlan / F) : 0; // l'entrée d'un plan (sauf le premier)
  const apres = Math.max(0, 1 - (p.ecran - R.tPlan) / F);
  out.plan = p; out.t = p.de + Math.min(p.ecran, R.tPlan) * p.vitesse; out.noir = Math.max(avant, apres) * 0.92;
  out.u = R.tPlan / p.ecran;
  return out;
}

/** Durée à l'écran de toute la lecture (s). */
export const dureeRalenti = (R) => (R.liste ?? []).reduce((s, p) => s + p.ecran, 0);

// ─────────────────────────── personne devant l'objectif (24/12) ───────────────────────────
// Un défenseur qui rentre dans son but passait à un mètre de la caméra du filet : son dos prenait la moitié de l'image pendant que la balle
// entrait. Le tampon sait d'avance où sera chacun : le plan se joue à blanc, et s'il est bouché, un autre prend sa place.
const PRES = 2.6, LARGE = 0.28, BOUCHE = 0.08, AUTRES_PLANS = [PLANS_RALENTI[1], PLANS_RALENTI[0], PLAN_AERIEN, PLANS_RALENTI[2], PLAN_FRAPPE];
/**
 * La part de l'image, en largeur, que des corps tout près de l'objectif prennent pendant ce plan (0 : personne). lire(t) : { balle, corps [{ x, z }
 * ou null : absent, ou le gardien, qui fait partie du plan] } à cet instant du tampon ; vue(c) : la demi-largeur de l'image à un mètre. Vu de haut, ou d'un plan qui cache déjà ceux qui
 * passent devant le buteur (match.js, degagerVue) : 0.
 */
export function bouche(plan, info, lire, vue) {
  if (plan.nom !== 'derriere' && plan.nom !== 'rasant') return 0;
  const c = {}, n = 14; let s = 0;
  for (let k = 0; k <= n; k++) {
    const I = lire(plan.de + ((plan.a - plan.de) * k) / n);
    cameraPlan(c, plan, info, I.balle, (plan.a - plan.de) / plan.vitesse / n, k === 0);
    const P = c.pos, dx = c.regard.x - P.x, dz = c.regard.z - P.z, L = Math.hypot(dx, dz) || 1, th = vue(c); let pris = 0;
    for (const b of I.corps) {
      if (!b) continue;
      const x = b.x - P.x, z = b.z - P.z, f = (x * dx + z * dz) / L, l = Math.abs(x * dz - z * dx) / L, demi = f * th;
      if (f > 0.15 && f < PRES) pris += Math.max(0, Math.min(demi, l + LARGE) - Math.max(-demi, l - LARGE)) / (2 * demi);
    }
    s += Math.min(1, pris);
  }
  return s / (n + 1);
}
/** Les plans du ralenti qui va se jouer, sans personne devant l'objectif. À appeler une fois le tampon figé, avant lancerRalenti. */
export function degagerPlans(R, T, lire, vue) {
  if (R.etat !== 'pret' || !R.variantes) return;
  const d = tempsDebut(T), f = tempsFin(T), pris = (p) => bouche({ ...p, de: Math.max(d, R.tBut + p.de), a: Math.min(f, R.tBut + p.a) }, R.info, lire, vue);
  // (une reprise en l'air se comprend de haut : le centre, puis la tête)
  const autres = R.info?.geste ? [PLAN_AERIEN, ...AUTRES_PLANS] : AUTRES_PLANS;
  R.plans = R.plans.map((p, i) => {
    let q = p, mieux = pris(p);
    if (mieux <= BOUCHE) return p;
    for (const o of autres) {
      if (R.plans.some((x, k) => k !== i && x.nom === o.nom)) continue;
      const e = pris(o);
      if (e < mieux - 0.02) { mieux = e; q = o; }
      if (e <= BOUCHE) break;
    }
    return q;
  });
}

// ─────────────────────────── les caméras des plans ───────────────────────────
/**
 * La caméra d'un plan (repère du jeu), qui suit la balle par un filtre doux (aucun tremblement) : c garde l'état
 * ({ pos, regard } et la balle suivie), remis à zéro au début de chaque plan (premier = true).
 * info : { zBut (la ligne du but marqué), xBut, buteur {x, z} (au moment du but), tir {x, z} (d'où il a frappé, s'il est connu) }.
 */
export function cameraPlan(c, plan, info, balle, dt, premier) {
  const s = Math.sign(info.zBut) || 1;
  const suivi = (c.suivi ??= { x: 0, y: 0, z: 0 });
  if (premier) { suivi.x = balle.x; suivi.y = balle.y; suivi.z = balle.z; }
  else {
    const k = 1 - Math.exp(-dt * (plan.nom === 'cube' ? 6 : 12)); // (le tampon est déjà lisse : un suivi serré garde la balle dans le cadre)
    suivi.x += (balle.x - suivi.x) * k; suivi.y += (balle.y - suivi.y) * k; suivi.z += (balle.z - suivi.z) * k;
  }
  const pos = (c.pos ??= { x: 0, y: 0, z: 0 }), regard = (c.regard ??= { x: 0, y: 0, z: 0 });
  c.debout = null; // (l'angle sur un téléphone tenu debout, quand il n'est pas celui du plan)
  if (plan.nom === 'derriere') {
    // dans le but, à hauteur de poitrine, tout contre le filet du fond : la balle arrive sur la caméra ; le regard
    // reste au moins 3 m devant la ligne (jamais à la verticale)
    pos.x = Math.max(-1.1, Math.min(1.1, -info.xBut * 0.6)); pos.y = 1.05; pos.z = info.zBut + s * 0.72;
    const loin = Math.max(2, Math.abs(suivi.z - info.zBut));
    regard.x = suivi.x; regard.y = Math.max(0.4, Math.min(1.4, suivi.y)); regard.z = info.zBut - s * loin;
    c.fov = 62; c.debout = 46;
  } else if (plan.nom === 'rasant') {
    // au ras du gazon, de côté, à mi-chemin entre le buteur et le but : le tir passe devant
    const bx = info.buteur.x, bz = info.buteur.z;
    const cote = bx >= 0 ? 1 : -1, mz = (bz + info.zBut) / 2;
    pos.x = Math.max(-8.5, Math.min(8.5, cote * (Math.abs(bx) + 3.6))); pos.y = 0.5; pos.z = mz;
    // (24/12 : elle lève les yeux avec une balle haute ; sur une tête, elle ne montrait que des genoux)
    regard.x = suivi.x; regard.y = 0.55 + 0.45 * Math.max(0, Math.min(1.7, suivi.y - 0.5)); regard.z = suivi.z * 0.7 + mz * 0.3;
    c.fov = 50;
  } else if (plan.nom === 'frappe') {
    // (17/12) derrière l'épaule du buteur, à 1,25 m du sol, tournée vers le but ; elle glisse de côté (0,15 m/s, sans
    // à-coup) et suit la balle de loin : le tir part dans le cadre
    // (d'où il a frappé ; à défaut, où il était quand la balle est entrée)
    const bx = (info.tir ?? info.buteur).x, bz = (info.tir ?? info.buteur).z;
    const dx = info.xBut - bx, dz = info.zBut - bz, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    if (premier || c.glisse == null) c.glisse = 0;
    c.glisse += dt * 0.22;
    const cote = bx >= 0 ? -1 : 1;
    const lat = 0.45 + c.glisse * 0.7;
    pos.x = bx - ux * 3.1 + uz * cote * lat; pos.y = 1.25; pos.z = bz - uz * 3.1 - ux * cote * lat;
    regard.x = bx + (suivi.x - bx) * 0.4 + ux * 2.4; regard.y = 0.9 + Math.min(1.2, suivi.y) * 0.3; regard.z = bz + (suivi.z - bz) * 0.4 + uz * 2.4;
    c.fov = 44;
  } else if (plan.nom === 'geste') {
    // le geste en pied, de trois quarts, à hauteur de hanche, du côté d'où venait la balle : on voit son visage et le contact. Jamais dans
    // l'axe de la balle, ni hors de la pelouse ; la caméra le suit s'il retombe, et tourne à peine
    const G = info.geste, C = info.cible ?? info.buteur, d = 4.3, y = C.y ?? 0.95;
    if (premier || c.angle == null) {
      let cout = Infinity;
      for (const a of [72, 95, 48, 120, 150]) for (const q of [1, -1]) {
        const an = G.hb + q * G.c * a * RAD, e = Math.abs(Math.atan2(Math.sin(an - G.vient), Math.cos(an - G.vient)));
        const k = Math.abs(a - 72) / 60 + (q < 0 ? 0.35 : 0) + (e < 26 * RAD ? 1 : 0) + (Math.abs(C.x + Math.sin(an) * d) > 9 || Math.abs(C.z + Math.cos(an) * d) > 14 ? 4 : 0);
        if (k < cout) { cout = k; c.angle = an; }
      }
      c.cx = C.x; c.cz = C.z; c.cy = y;
    } else { const k = 1 - Math.exp(-dt * 4); c.cx += (C.x - c.cx) * k; c.cz += (C.z - c.cz) * k; c.cy += (y - c.cy) * k; c.angle += dt * 0.07; }
    pos.x = c.cx + Math.sin(c.angle) * d; pos.y = 0.9; pos.z = c.cz + Math.cos(c.angle) * d;
    regard.x = c.cx; regard.y = 0.42 + 0.68 * c.cy; regard.z = c.cz;
    c.fov = 50;
  } else if (plan.nom === 'celebration') {
    // le buteur en gros plan, de face, à hauteur de visage (info.cible : où il est et vers où il regarde, à cette image) ;
    // la caméra le suit par un filtre doux ; (17/12) elle tourne lentement autour de lui (0,28 rad/s) en se rapprochant
    const C = info.cible ?? { x: info.buteur.x, z: info.buteur.z, fx: 0, fz: -s };
    if (premier || c.orbite == null) { c.orbite = 0; c.ecart = ecartPelouse(C, Math.atan2(C.fx, C.fz) - 0.2, 2.6); }
    c.orbite += dt;
    const a0 = Math.atan2(C.fx, C.fz) - 0.35 + c.ecart + c.orbite * 0.28, d = Math.max(1.9, 2.6 - c.orbite * 0.18);
    const vx = C.x + Math.sin(a0) * d, vz = C.z + Math.cos(a0) * d;
    if (premier || c.cx == null) { c.cx = C.x; c.cz = C.z; c.vx = vx; c.vz = vz; }
    else { const k = 1 - Math.exp(-dt * 5); c.cx += (C.x - c.cx) * k; c.cz += (C.z - c.cz) * k; c.vx += (vx - c.vx) * k; c.vz += (vz - c.vz) * k; }
    pos.x = c.vx; pos.y = 1.5; pos.z = c.vz;
    regard.x = c.cx; regard.y = 1.42; regard.z = c.cz;
    c.fov = 40;
  } else if (plan.nom === 'aerien') {
    // de très loin et de très haut, derrière le rond central : tout le camp, le tir qui file vers le but
    const cote = info.buteur.x >= 0 ? 1 : -1;
    if (info.plafond) { pos.x = cote * 6.4; pos.y = info.plafond; pos.z = info.zBut - s * 17.5; c.fov = 64; } // (en salle : une grue, sous le cube)
    else { pos.x = cote * 3.5; pos.y = 15.5; pos.z = info.zBut - s * 19; c.fov = 58; } // (24/12 : à 24 m de haut, sur un téléphone, on ne voyait plus la balle)
    regard.x = suivi.x * 0.25; regard.y = 0; regard.z = info.zBut - s * (info.plafond ? 5 : 8); regard.z += (suivi.z - regard.z) * 0.2;
  } else {
    // du cube : en plongée entre le buteur et le but, la balle au centre
    pos.x = suivi.x * 0.6 + 0.01; pos.y = 10.5; pos.z = (suivi.z + info.zBut) / 2 - s * 2.2;
    regard.x = suivi.x; regard.y = 0; regard.z = (suivi.z * 2 + info.zBut) / 3;
    c.fov = 46;
  }
  // la mise au point : le buteur (la frappe, la célébration), la balle au ras du sol ; vus de haut ou du but, tout est net
  c.net = plan.nom === 'celebration' || plan.nom === 'geste' ? Math.hypot(pos.x - regard.x, pos.z - regard.z) + 0.5
    : plan.nom === 'frappe' ? Math.max(4.2, Math.hypot(pos.x - suivi.x, pos.z - suivi.z) + 0.6)
      : plan.nom === 'rasant' ? Math.max(3.5, Math.hypot(pos.x - suivi.x, pos.z - suivi.z) + 0.8) : 0;
  c.flou = FLOU_PLAN[plan.nom] ?? 0;
  return c;
}
