// Le ralenti du but en plusieurs angles (bola-app#26, lot 4). Sans three ni DOM : le banc (tools/jeu-banc.ts) le
// fait tourner contre la vraie simulation.
//
// LA RÈGLE : le ralenti ne fait JAMAIS avancer la simulation. Il relit un tampon de ce que l'écran a montré (les corps
// posés : chaque os, la racine, le ballon), enregistré à 60 images par seconde de temps de jeu sur les 4,6 dernières
// secondes. Pendant la lecture, match.js ne fait plus aucun pas (simGelee) ; le match reprend ensuite exactement où il
// était, au pas près (même empreinte qu'un match sans ralenti : contrôlé par le banc).
//
// Le tampon (creerTampon) est générique : une image = `taille` nombres, décrits par `genres` (0 : valeur interpolée en
// ligne droite ; 1 : début d'un quaternion, interpolé sur la sphère ; 2 : angle, interpolé par le plus court chemin ;
// 3 : drapeau, celui de l'image la plus proche). match.js y écrit les os ; le banc, ce qu'il veut.
//
// Le metteur en scène (creerRalenti) : un but arme le ralenti ; le tampon se fige 0,95 s après la ligne (le filet qui bouge, le buteur qui part) ;
// quand la fête a été vue (phase « but » presque finie), match.js choisit les plans et lance la lecture. (23/12) La fête se voit en direct, d'une
// caméra qui attend le buteur (rendu/camera.js) : le ralenti ne la montre plus, deux angles du but, et on rejoue. (25/12) Les caméras, le choix des
// deux plans et la vitesse du film à chaque instant sont dans ralenti-plans.js. Un fondu très court entre les deux (par l'exposition : aucune passe
// de plus). Un toucher, A / ✕, Entrée ou Espace passe le ralenti. Mouvement réduit : jamais de ralenti (ni de plan qui bouge).
import { allure, realiser, instantTir, tempsBut, tempsFrappe } from './ralenti-plans.js';

// (23/12 : 60 images par seconde, 30 avant ; entre deux images à 1/30 s, le pied d'une frappe parcourt 60 cm, il passait à côté du ballon)
export const RALENTI = { duree: 4.6, frequence: 60, apres: 0.95, fondu: 0.1 };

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

/** Ces nombres-là seulement (I : leur place dans une image, tous interpolés en ligne droite) de l'image au temps t : où est chacun, sans relire ses os. */
export function lireQuelques(T, t, I, out) {
  if (!T.n) return out;
  let lo = 0, hi = T.n - 1; const v = Math.max(tempsDebut(T), Math.min(tempsFin(T), t));
  while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (T.t[idx(T, mi)] <= v) lo = mi; else hi = mi; }
  const a = idx(T, lo), b = idx(T, hi), d = T.t[b] - T.t[a], u = d > 0 ? (v - T.t[a]) / d : 0, A = a * T.taille, B = b * T.taille, D = T.data;
  for (let i = 0; i < I.length; i++) out[i] = D[A + I[i]] + (D[B + I[i]] - D[A + I[i]]) * u;
  return out;
}

// ─────────────────────────── le metteur en scène ───────────────────────────
/**
 * etat : 'direct' (rien) → 'arme' (un but : le tampon enregistre encore 0,9 s) → 'pret' (tampon figé) → 'lecture'
 * → 'direct'. reduit : jamais de ralenti.
 */
export function creerRalenti({ reduit = false, plans = null } = {}) {
  // plans : une liste imposée (le banc) ; sinon ceux que choisit choisirPlans ; dernieres : les caméras du but d'avant
  return { reduit, plans, imposes: plans, dernieres: [], etat: 'direct', tBut: 0, info: null, plan: -1, tPlan: 0, lu: 0, fondu: 0, passe: false };
}

/** Un but au temps de jeu t (info : qui, d'où, vers quel but ; pour les plans, ralenti-plans.js). */
export function armerRalenti(R, t, info) {
  if (R.reduit) return false;
  R.etat = 'arme'; R.tBut = t; R.info = info; R.plan = -1;
  // (sans personne pour choisir : l'épaule du buteur, puis le poteau)
  if (!R.imposes) { const F = instantTir(info); R.plans = [{ nom: 'epaule', cote: 1, ...tempsFrappe(F) }, { nom: 'poteau', cote: 1, ...tempsBut(F) }]; }
  return true;
}

/** Les deux plans de ce but, choisis à blanc dans le tampon. À appeler une fois qu'il est figé, avant lancerRalenti (lire et vue : ralenti-plans.js, noter). */
export function choisirPlans(R, T, lire, vue, impose = null) {
  if (R.etat !== 'pret' || R.imposes) return;
  R.plans = realiser(R.info, lire, vue, { tBut: R.tBut, dernieres: R.dernieres, impose }); R.dernieres = R.plans.map((p) => p.nom);
}

/** À chaque image du direct : fige le tampon quand il a assez d'après-but. */
export function suivreRalenti(R, T, t) {
  if (R.etat === 'arme' && t >= R.tBut + RALENTI.apres) { T.fige = true; R.etat = 'pret'; }
}

/**
 * Les plans réellement jouables (bornés au tampon), avec leur durée à l'écran et la course du temps (S : combien de secondes d'écran jusqu'à
 * chaque centième du plan ; le film ralentit et accélère, l'horloge de la page non).
 */
export function plansJouables(R, T) {
  const d = tempsDebut(T), f = tempsFin(T), out = [], n = 100;
  for (const p of R.plans) {
    const de = Math.max(d, R.tBut + p.de), a = Math.min(f, R.tBut + p.a); if (a - de <= 0.25) continue;
    const S = new Float64Array(n + 1); for (let i = 1; i <= n; i++) S[i] = S[i - 1] + (a - de) / n / allure(p, de + ((a - de) * (i - 0.5)) / n - R.tBut);
    out.push({ ...p, de, a, S, ecran: S[n] });
  }
  return out;
}
/** L'instant du film montré u secondes après le début du plan. */
function instant(p, u) {
  const S = p.S; let lo = 0, hi = S.length - 1; if (u >= S[hi]) return p.a;
  while (hi - lo > 1) { const mi = (lo + hi) >> 1; if (S[mi] <= u) lo = mi; else hi = mi; }
  return p.de + ((p.a - p.de) * (lo + (u - S[lo]) / (S[hi] - S[lo]))) / (S.length - 1);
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
 * entre deux plans), vitesse (du film, à cet instant), fini } ; fini : le direct reprend (R.etat = 'direct', tampon libéré).
 */
export function avancerRalenti(R, T, dtReel, out = {}) {
  out.fini = false;
  if (R.etat !== 'lecture') { out.fini = true; return out; }
  if (R.passe) { R.etat = 'direct'; T.fige = false; out.fini = true; out.noir = 0; return out; }
  R.tPlan += dtReel; R.lu += dtReel;
  let p = R.liste[R.plan];
  if (R.tPlan >= p.ecran) {
    // (25/12) le reste de l'image passe au plan suivant : jeté, il faisait finir le ralenti une image après son compte (dureeRalenti - R.lu)
    R.plan++; R.tPlan -= p.ecran;
    if (R.plan >= R.liste.length) { R.etat = 'direct'; T.fige = false; out.fini = true; out.noir = 0; return out; }
    p = R.liste[R.plan];
  }
  const F = RALENTI.fondu;
  const avant = R.plan > 0 ? Math.max(0, 1 - R.tPlan / F) : 0; // l'entrée d'un plan (sauf le premier)
  const apres = R.plan < R.liste.length - 1 ? Math.max(0, 1 - (p.ecran - R.tPlan) / F) : 0; // (le dernier finit sous le volet)
  out.plan = p; out.t = instant(p, R.tPlan); out.vitesse = allure(p, out.t - R.tBut); out.noir = Math.max(avant, apres) * 0.92;
  out.u = R.tPlan / p.ecran;
  return out;
}

/** Durée à l'écran de toute la lecture (s). */
export const dureeRalenti = (R) => (R.liste ?? []).reduce((s, p) => s + p.ecran, 0);
