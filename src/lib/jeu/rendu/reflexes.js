// Les réflexes (23/12, Bola : « des animations similaires à FC Mobile et à FIFA 27 », « une grosse passe globale de naturalité,
// d'humain »). Mesuré sur quatre matchs : une passe adverse file à moins d'un mètre et demi d'un joueur vingt-cinq fois par match, et neuf
// fois sur dix il ne bougeait pas un cil. Un vrai défenseur se jette, trop tard ou trop court ; devant une frappe, il se protège.
//
//   · IL TEND LA JAMBE. La balle va passer bas, à portée d'enjambée : il le voit au coup de pied qui part (le corps ouvert, la jambe qui
//     fouette), pas une fois qu'elle est loin. Le pied quitte l'herbe et va vers le chemin de la balle : elle passe au bout de sa pointe,
//     il finit là où elle vient de passer.
//       – arrêté, ou en garde : une fente. L'autre genou plie, le bassin descend et suit, les bras s'ouvrent, le buste fait contrepoids,
//         puis il repousse le sol et repart ;
//       – en course : une foulée plus longue. Le pied déjà en l'air va se poser là-bas, et la course reprend de cet appui-là.
//   · IL SE PROTÈGE. Une frappe arrive sur lui, plus haut que le genou : il lui tourne l'épaule, rentre la tête, un avant-bras devant le
//     visage, l'autre main devant le ventre.
//
// Tout se lit dans la simulation, rien n'y revient : la balle passe comme elle serait passée (la couper, c'est sim/contacts.js et sim/ia.js,
// qui s'annoncent avant ; ici, seulement ceux qui ne l'auront pas). Un geste, un contrôle, une course lancée : le réflexe s'efface.
import * as THREE from 'three';
import { cadence } from '../sim/corps.js';
import { phasePied } from '../sim/foulee.js';
import { enGarde } from '../sim/garde.js';
import { estFrappe } from '../sim/gestes.js';
import { partAuSol } from './jambes.js';
import { poseNeuve } from './pose.js';

const DEG = Math.PI / 180, G = 9.81, LOIN = -99, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Les réglages (mètres, secondes, degrés, m/s). */
export const REFLEXE = {
  pres: 0.2, voit: 0.13,           // il réagit à ce qui passera près de lui dans moins de tant de secondes ; et voit partir le coup de pied d'autant
  repos: 1.25,                     // et pas deux fois dans ce temps-là
  tend: {
    ecart: [0.34, 1.5], haut: 0.7, balle: 5.5, vite: 4.6, cote: 112, // la balle passe entre ces deux distances, sous cette hauteur, plus vite que ça ; lui court moins vite que ça, elle n'est pas dans son dos
    va: [0.15, 0.21], apres: 0.06, tient: 0.06, pose: 0.05, rend: 0.3, // le temps d'y aller (selon la distance), au plus tôt après elle, là-bas, pour s'y poser, et pour revenir
    court: 0.33, loin: 0.1,        // la cheville s'arrête à tant de son chemin tant qu'elle n'est pas passée (la pointe est à deux doigts d'elle), puis à tant
    plus: 0.1, passeur: 0.42,      // un peu plus loin que la balle, vers où elle s'en va ; jamais plus près de l'endroit d'où elle est partie (l'autre y a ses jambes)
    bas: [0.07, 0.235], suit: [0.05, 0.2], // le bassin sous sa hauteur debout, et de combien il suit le pied : tout près, au plus loin
    bassin: 24, buste: 17, contre: 10, vrille: 13, // le bassin tourné vers elle, le buste penché, couché à l'opposé, les épaules en travers
    pied: 48, pointe: -5,          // le pied ouvert, l'intérieur vers la balle, la pointe un peu relevée
  },
  // en course : il se pose entre ces deux instants après elle, sa foulée avance ou attend d'autant (en foulées) ; le reste, comme une fente, en plus léger
  course: { des: 1.9, apres: [0.04, 0.15], avance: [-0.1, 0.3], rend: 0.9, croise: 0.3, bas: 0.09, buste: 7, contre: 7, vrille: 16, pied: 16, poids: 0.75 },
  couvre: { ecart: 1.4, haut: [0.45, 2.05], balle: 12.5, monte: 24, rend: 9, tient: 0.13, tourne: 34, buste: 15, couche: 9, tete: 22, rentre: 17, bas: 0.07 },
};

const REFLEXES = new WeakMap();
const neuf = (M) => ({ t: LOIN, g: M.joueurs.length * 6151 + 29, j: M.joueurs.map(() => ({ nom: null, t0: LOIN, vol: null, qui: null, tB: 0, tA: 0, fin: LOIN, x: 0, z: 0, y: 0, nx: 0, nz: 1, d: 1, c: 1, k: 1, pas: false, dph: 0, ph: 0 })) });
const de = (R) => { R.g = (R.g * 1103515245 + 12345) & 0x7fffffff; return (R.g >>> 8) / 0x7fffff; };

/** Les réflexes de ce match-là, à jour ; null hors d'un vrai match (la ville, un duel de rue). */
export function reflexesDe(M) {
  if (!M.score || !M.joueurs || M.joueurs.length < 4 || M.terrain === 'rue') return null;
  let R = REFLEXES.get(M); if (!R || R.j.length !== M.joueurs.length || M.t < R.t - 0.5) REFLEXES.set(M, (R = neuf(M)));
  if (M.t > R.t) { observer(M, R, Math.min(0.1, M.t - R.t)); R.t = M.t; }
  return R;
}

/** Celui du joueur j en ce moment, ou null. */
export function reflexeDe(M, j) {
  const q = reflexesDe(M)?.j[j.i];
  return q && q.nom && M.t < q.fin ? q : null;
}

/** De combien sa foulée affichée devance celle de la simulation (en foulées) : le pied d'un réflexe s'est posé avant son heure, la course en repart. */
export const foulee = (M, j) => reflexesDe(M)?.j[j.i].ph ?? 0;

/** Il a mieux à faire : un geste, un contrôle annoncé, la balle est pour lui, un duel d'épaules, il est au sol. */
const pris = (M, j) => j.gardien || j.absent || j.mode !== 'loco' || !!j.g || !!j.ep || M.balle.possesseur === j.i || M.balle.recepteur === j.i || (j.ct != null && j.ct.t > M.t - 0.1) || (j.ponte && M.t - j.ponte.t < 0.9);

const S = { h: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, v: 0, e: 0, qui: 0, vol: null, tir: false, tot: false }, A = { t: 0, d: 0, y: 0 };
/** La balle qui file, ou celle qu'un pied va frapper dans un instant (S.h) : d'où, vers où, à quelle vitesse. Faux : rien à voir. */
function trajet(M) {
  const b = M.balle, J = M.joueurs;
  if (b.garde != null) return false;
  if (b.possesseur == null && b.dernier != null && M.t - b.dernierT < 2.5) {
    const v = Math.hypot(b.v.x, b.v.z); if (v < REFLEXE.tend.balle) return false;
    S.h = 0; S.x = b.p.x; S.y = b.p.y; S.z = b.p.z; S.vx = b.v.x; S.vy = b.v.y; S.vz = b.v.z; S.v = v; S.e = J[b.dernier].e; S.qui = b.dernier; S.vol = b.dernierT; S.tir = !!b.tir;
    return true;
  }
  const p = b.possesseur != null ? J[b.possesseur] : null, D = p?.g && !p.g.fait ? p.g.donnees : null, spec = D?.tir ? D.spec : null, c = p?.ct;
  if (!spec || !c || spec.lobe || spec.type === 'lob' || spec.type === 'centre' || spec.type === 'lobFrappe') return false;
  const h = c.t - M.t; if (!(h > 0 && h < REFLEXE.voit)) return false;
  const tir = estFrappe(spec.type), v = tir ? 19 : 12;
  S.h = h; S.x = c.x; S.y = c.y; S.z = c.z; S.vx = c.dx * v; S.vy = 0; S.vz = c.dz * v; S.v = v; S.e = p.e; S.qui = p.i; S.vol = null; S.tir = tir;
  return true;
}
/** Au plus près de lui : dans combien de temps, à quelle distance, à quelle hauteur. */
function approche(j) {
  const wx = S.vx - j.v.x, wz = S.vz - j.v.z, rx = S.x - S.vx * S.h - j.p.x, rz = S.z - S.vz * S.h - j.p.z, t = A.t = Math.max(S.h, -(rx * wx + rz * wz) / (wx * wx + wz * wz || 1)), a = t - S.h;
  A.d = Math.hypot(rx + wx * t, rz + wz * t); A.y = Math.max(0.11, S.y + S.vy * a - 0.5 * G * a * a);
  return A;
}

function observer(M, R, dt) {
  const J = M.joueurs;
  for (const j of J) {
    const q = R.j[j.i], K = REFLEXE.course, a = M.t - q.t0, occupe = pris(M, j);
    if (q.nom && (M.t >= q.fin || occupe)) { q.nom = null; q.fin = Math.min(q.fin, M.t); }
    // (sa foulée : elle avance pour se poser avec ce pied-là, puis rend ce qu'elle a pris ; plus vite si la balle est pour lui)
    if (q.nom === 'tend' && q.pas && a < q.tA) q.ph = q.dph * lisse(a / q.tA);
    else if (q.ph) { const l = (Math.abs(q.dph) / K.rend) * dt * (occupe ? 3 : 1); q.ph = Math.abs(q.ph) <= l ? 0 : q.ph - Math.sign(q.ph) * l; }
  }
  if (M.phase !== 'jeu' || M.hors || M.arret || !trajet(M)) return;
  for (const j of J) {
    const q = R.j[j.i];
    if (j.e === S.e) continue;
    // (il est parti sur le coup de pied : la balle est là, il ajuste ; s'il s'est trompé de côté, tant pis)
    if (q.nom === 'tend' && q.vol == null && S.vol != null && S.qui === q.qui && S.vol > q.t0) { q.vol = S.vol; approche(j); viser(M, j, q); continue; }
    if ((S.vol != null && q.vol === S.vol) || M.t - q.t0 < REFLEXE.repos || pris(M, j)) continue;
    approche(j); if (A.t > REFLEXE.pres) continue;
    if (A.d < 1.6 && (A.y < REFLEXE.tend.haut ? seJeter(M, R, j, q) : seProteger(M, j, q))) { q.vol = S.vol; q.qui = S.qui; q.t0 = M.t; }
    else if (S.vol != null && A.t <= 0) q.vol = S.vol; // (elle s'éloigne déjà : c'est vu)
  }
}

const L = { x: 0, z: 0, nx: 0, nz: 0, d: 0, tB: 0 };
/** Sur le chemin de la balle, l'endroit le plus près du corps qu'il aura quand elle passera, un peu plus loin vers où elle va. */
function ligne(j) {
  const K = REFLEXE.tend, ux = S.vx / S.v, uz = S.vz / S.v, px = j.p.x + j.v.x * A.t * 0.9, pz = j.p.z + j.v.z * A.t * 0.9;
  const pr = S.h > 0 || S.tot ? K.passeur : 0, l = Math.max(pr, (px - S.x) * ux + (pz - S.z) * uz) + K.plus;
  L.x = S.x + ux * l; L.z = S.z + uz * l; const dx = L.x - px, dz = L.z - pz; L.d = Math.hypot(dx, dz) || 1; L.nx = dx / L.d; L.nz = dz / L.d; L.tB = S.h + l / S.v;
  return L;
}

/** La balle vient de partir : le pied déjà en route va là où elle passe vraiment, si c'est du même côté. */
function viser(M, j, q) {
  S.tot = true; ligne(j);
  if (L.d > 1.75 || L.nx * q.nx + L.nz * q.nz < 0.6) return;
  q.x = L.x; q.z = L.z; q.nx = L.nx; q.nz = L.nz; q.d = L.d; q.tB = M.t - q.t0 + L.tB; q.y = clamp(A.y - 0.11, 0, 0.32);
  if (!q.pas) { const f = q.fin - q.tA; q.tA = Math.max(q.tA, q.tB + REFLEXE.tend.apres); q.fin = f + q.tA; }
}

/** Il se jette : quel pied, où, quand. */
function seJeter(M, R, j, q) {
  const K = REFLEXE.tend, C = REFLEXE.course, s = Math.hypot(j.v.x, j.v.z), d = A.d;
  if (d < K.ecart[0] || d > K.ecart[1] || s > K.vite || de(R) > 0.94 - 0.35 * lisse((d - 1.05) / 0.45)) return false;
  S.tot = S.vol != null && M.t - S.vol < 0.3; ligne(j);
  const sc = Math.sin(j.cap), cc = Math.cos(j.cap), lat = (L.nx * cc - L.nz * sc) * Math.min(L.d, 0.95), av = L.nx * sc + L.nz * cc;
  if (av < Math.cos(K.cote * DEG) || L.d > 1.75) return false;
  const pas = s > C.des && !enGarde(j, false); let tA = Math.max(K.va[0] + (K.va[1] - K.va[0]) * lisse((d - 0.4) / 0.7), L.tB + K.apres), c = 0; q.dph = 0;
  if (pas) {
    // en course, il ne se jette pas sur le côté : le pied qui est en l'air, ou qui va quitter l'herbe, va se poser là-bas
    if ((L.nx * j.v.x + L.nz * j.v.z) / s < 0.3) return false;
    const f = cadence(s, false), sol = partAuSol(s), t0 = Math.max(0.13, L.tB + C.apres[0]), t1 = Math.max(0.2, L.tB + C.apres[1]); let mieux = 9;
    for (let i = 0; i < 2; i++) {
      const x = phasePied(j.phase, i), sg = i ? -1 : 1; if (x < sol - 0.07 || x > 0.9 || sg * lat < -C.croise) continue;
      const tn = (1 - x) / f, t = clamp(tn, t0, t1), r = 1 - x - f * t, e = Math.abs(r) + 0.25 * Math.max(0, -sg * lat);
      if (r > C.avance[0] && r < C.avance[1] && e < mieux) { mieux = e; c = sg; tA = t; q.dph = r; }
    }
    if (!c) return false;
  } else {
    // (le pied du côté où elle passe ; droit devant, celui qui est en l'air, ou le plus près de se lever)
    const xg = phasePied(j.phase, 0), xd = phasePied(j.phase, 1);
    c = Math.abs(lat) > 0.24 || s < 0.5 ? (Math.abs(lat) > 0.12 ? Math.sign(lat) : S.vx * cc - S.vz * sc >= 0 ? 1 : -1) : xg > xd ? 1 : -1;
  }
  Object.assign(q, { nom: 'tend', pas, tA, tB: L.tB, x: L.x, z: L.z, nx: L.nx, nz: L.nz, d: L.d, y: clamp(A.y - 0.11, 0, 0.32), k: lisse((L.d - 0.25) / 0.95), c });
  q.fin = M.t + tA + (pas ? 0.03 : K.tient + K.pose) + K.rend;
  return true;
}

/** Une frappe lui arrive dessus : quelle épaule, et quand. */
function seProteger(M, j, q) {
  const K = REFLEXE.couvre, b = M.balle, t = A.t, d = A.d;
  if (!S.tir || S.h > 0 || d > K.ecart || A.y > K.haut[1] || A.y < K.haut[0] || Math.hypot(S.v, S.vy) < K.balle) return false;
  const rx = b.p.x - j.p.x, rz = b.p.z - j.p.z, a = angle(Math.atan2(rx, rz) - j.cap), wx = b.v.x * Math.cos(j.cap) - b.v.z * Math.sin(j.cap), wz = b.v.x * Math.sin(j.cap) + b.v.z * Math.cos(j.cap);
  if (Math.abs(a) > 100 * DEG) return false; // (dans son dos : il ne la voit pas)
  // (le côté où elle passe : c'est cette épaule-là qu'il lui présente)
  const lat = rx * Math.cos(j.cap) - rz * Math.sin(j.cap) + wx * t;
  Object.assign(q, { nom: 'couvre', pas: false, dph: 0, tA: Math.max(0.09, t), tB: t, y: A.y, k: 1 - 0.45 * lisse((d - 0.7) / 0.7), c: Math.abs(lat) > 0.08 ? Math.sign(lat) : wx * wz > 0 ? -1 : 1 });
  q.fin = M.t + q.tA + K.tient + 0.4;
  return true;
}

const HAUT = ['spine', 'spine1', 'spine2', 'neck', 'head', 'leftshoulder', 'leftarm', 'leftforearm', 'lefthand', 'rightshoulder', 'rightarm', 'rightforearm', 'righthand'], DOS = 3;

/** Un ressort sans rebond, gardé dans R. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

/**
 * Le corps d'un réflexe, par-dessus la course, l'attente ou la garde : maj(e, dt, I) ; e.reflexe : ce qu'en dit rendu/etat.js ; I : comme
 * la garde. Rend ce que lisent les jambes (ctx.tend, rendu/jambes.js) : { i (le pied), k, va (il y est ou il y va), pas (en course),
 * u (0 → 1 : son chemin), pose (0 → 1 : il se pose là), p (l'endroit, repère du jeu ; y : au-dessus de l'herbe), lacet (vu de son cap), tangage }.
 */
export function creerCorpsReflexe(perso, pose) {
  if (!pose || !perso.rig?.bones) return null;
  const Qn = () => new THREE.Quaternion(), P = poseNeuve(); P.tel = true;
  const os = HAUT.map((n) => perso.rig.bones.get(n)?.obj ?? null), q0 = os.map(Qn), q1 = Qn(), H = new THREE.Vector3();
  const jambes = [0, 1].map(() => ({ A: new THREE.Vector3(), K: new THREE.Vector3(), q: Qn() }));
  const J = { i: 0, id: 0, k: 0, va: false, pas: false, u: 0, pose: 0, p: { x: 0, y: 0, z: 0 }, lacet: 0, tangage: 0 }, taille = perso.taille ?? 1;
  let R = {}, nom = null, l = 0, f = 1, force = 1, haut = 1;
  const etat = { k: 0 };
  function maj(e, dt, I) {
    const E = e.saut ? null : e.reflexe, KT = REFLEXE.tend, KP = REFLEXE.course, KC = REFLEXE.couvre;
    if (E && E.id !== J.id) { R = { k: R.k ?? 0, kV: R.kV ?? 0 }; nom = E.nom; J.id = E.id; J.i = E.c > 0 ? 0 : 1; J.pas = E.pas; }
    const tend = nom === 'tend', pas = tend && J.pas, dure = !E ? 0 : !tend ? E.tA + KC.tient : pas ? E.tA + 0.03 : E.tA + KT.tient + KT.pose;
    const veut = E && E.age >= 0 && E.age < dure ? I.libre * (pas ? KP.poids : 1) : 0;
    if (e.saut) { R = {}; nom = null; }
    const k = etat.k = clamp(suivre(R, 'k', veut, dt, veut > (R.k ?? 0) ? (tend ? 21 : KC.monte) : tend ? 9.5 : KC.rend), 0, 1);
    J.va = !!E && tend && veut > 0.4; J.k = tend ? k : 0;
    if (k < 0.004 || !nom) { if (!E) nom = null; return null; }
    const c = J.i ? -1 : 1, tete = I.tete, B = P.bras;
    if (E) { force = E.k; haut = lisse((E.y - 0.75) / 0.6); }
    if (tend) {
      if (E) {
        // où va sa cheville : au bord du chemin de la balle tant qu'elle n'est pas passée, puis dessus
        const m = Math.min(E.d - 0.12, KT.court + (KT.loin - KT.court) * lisse((E.age - E.tB) / 0.09)); J.p.x = E.x - E.nx * m; J.p.z = E.z - E.nz * m; J.p.y = E.y;
        const dx = J.p.x - e.pos.x, dz = J.p.z - e.pos.z, sv = Math.sin(I.capV), cv = Math.cos(I.capV), D = Math.hypot(dx, dz) || 1;
        l = (dx * cv - dz * sv) / D; f = (dx * sv + dz * cv) / D;
        J.u = clamp(E.age / E.tA, 0, 1); J.pose = pas ? lisse((E.age - E.tA + 0.03) / 0.03) : lisse((E.age - E.tA) / KT.pose);
      }
      const a = 0.35 + 0.65 * force, X = suivre(R, 'l', l, dt, 20), F = suivre(R, 'f', f, dt, 20), lat = Math.abs(X), dev = Math.max(0, F);
      J.lacet = c * (pas ? KP.pied : KT.pied * (0.45 + 0.55 * lat)) * DEG; J.tangage = KT.pointe * DEG;
      // le bassin descend, suit le pied et s'ouvre vers lui ; droit devant, c'est la hanche de cette jambe qui avance
      pose.lieu('hips', H); const sous = pose.hanches - H.y, bas = (pas ? KP.bas * a : KT.bas[0] + (KT.bas[1] - KT.bas[0]) * force) * taille, suit = pas ? 0 : (KT.suit[0] + (KT.suit[1] - KT.suit[0]) * force) * taille;
      P.h = -Math.max(0, bas - sous) * k; P.x = X * suit * k; P.z = (F * suit * 0.8 - (pas ? 0 : 0.02)) * k;
      P.bl = a * (KT.bassin * X - c * 11 * dev) * DEG * k; P.bt = (pas ? 0 : 5) * a * DEG * k; P.br = c * 4 * a * lat * DEG * k;
      // le buste fait contrepoids, l'épaule d'en face devant
      P.tl = a * (c * (pas ? KP.vrille : KT.vrille) * (0.4 + 0.6 * dev) + 9 * X) * DEG; P.tt = ((pas ? KP.buste : KT.buste) - 6 * dev * a) * DEG; P.tr = -c * (pas ? KP.contre : KT.contre) * a * (0.35 + 0.65 * lat) * DEG;
      P.hl = clamp(tete.lacet, -66 * DEG, 66 * DEG); P.ht = clamp(tete.tangage, -8 * DEG, 32 * DEG); P.hr = -0.55 * P.tr;
      for (let i = 0; i < 2; i++) {
        const A = B[i], meme = (i ? -1 : 1) === c;
        if (pas) { A.ouvert = (meme ? 34 : 30) * DEG; A.devant = (meme ? -34 : 40) * DEG; A.coude = (meme ? 58 : 66) * DEG; }
        else { A.ouvert = (meme ? 18 + 38 * a : 20 + 52 * a) * DEG; A.devant = (meme ? -8 - 24 * a : 10 + 26 * a) * DEG; A.coude = (meme ? 58 - 12 * a : 56 - 24 * a) * DEG; } // (une petite fente : les bras restent près du corps)
        A.dedans = 6 * DEG; A.tourne = 0;
      }
    } else {
      // il lui tourne l'épaule, la tête rentrée ; un avant-bras monte devant le visage, l'autre main descend devant le ventre
      const T = KC, a = force;
      pose.lieu('hips', H); P.h = -Math.max(0, T.bas * taille - (pose.hanches - H.y)) * k; P.x = -c * 0.035 * a * k; P.z = -0.045 * a * k; P.bl = -c * 0.45 * T.tourne * a * DEG * k; P.bt = 3 * DEG * k; P.br = 0;
      P.tl = -c * T.tourne * a * DEG; P.tt = T.buste * a * DEG; P.tr = -c * T.couche * a * DEG;
      P.hl = P.tl - c * T.tete * a * haut * DEG + (1 - a) * tete.lacet; P.ht = (T.rentre * a + 6) * DEG; P.hr = -c * 7 * a * DEG;
      for (let i = 0; i < 2; i++) {
        const A = B[i], pres = (i ? -1 : 1) === c;
        if (pres) { A.ouvert = (26 + 26 * haut) * DEG; A.devant = (18 + 34 * haut) * DEG; A.coude = (82 + 38 * haut) * DEG; A.dedans = (46 - 18 * haut) * DEG; }
        else { A.ouvert = 14 * DEG; A.devant = (20 + 16 * haut) * DEG; A.coude = (70 + 34 * haut) * DEG; A.dedans = 58 * DEG; }
        A.tourne = 0;
      }
    }
    for (let i = 0; i < os.length; i++) if (os[i]) q0[i].copy(os[i].quaternion);
    pose.retenirJambes(jambes); pose.poser(P); pose.rendreJambes(jambes);
    for (let i = 0; i < os.length; i++) { const o = os[i]; if (!o) continue; const p = k * (i < DOS ? 0.86 : 1); if (p < 0.999) { q1.copy(o.quaternion); o.quaternion.copy(q0[i]).slerp(q1, p); } }
    return J;
  }
  return { maj, etat };
}
