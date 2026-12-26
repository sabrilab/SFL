// Le corps du gardien (23/12, Bola : « on fait une grosse passe sur le gardien parce que c'est important. Faut qu'il soit plus
// dynamique, plus réactif, plus présent, plus naturel »). Avant, il rejouait une capture d'attente, les pieds collés à l'herbe, puis un
// plongeon toujours le même. Ici, comme les dribbles et les tacles, tout est dessiné, à partir de ce que la simulation sait de lui :
//
//   · Ses pieds sont posés dans le monde et n'y glissent jamais. Quand son corps s'éloigne d'un appui, ce pied fait un pas : des pas
//     chassés vifs de côté, le pied du côté où il va d'abord ; de petits pas pour se replacer. À la frappe, le petit saut (k.saute).
//   · Sa garde vit avec le jeu : la balle loin, il est droit, les bras le long du corps ; elle approche, il descend, les mains montent
//     et s'ouvrent, il danse sur l'avant des pieds ; seul face à lui, il se fait grand, les bras écartés. Les yeux ne la quittent pas.
//   · Une parade (sim/gardien-parades.js) : le bassin, le buste et les mains viennent de la simulation, les gants sont là où la balle est
//     testée. S'y ajoutent les jambes (celle qui pousse, celle qui monte), les paumes tournées vers la balle, les doigts, la tête.
//   · Le relevé est une capture (k_low), et ses relances aussi : rendu/animateur.js les joue ; ses pieds repartent d'où elles les laissent.
//   · Après : il serre le poing et replace les siens quand il a sorti une balle ; il baisse la tête quand elle est entrée (HUMEURS).
import * as THREE from 'three';
import { corpsNeuf, corpsParade, CORPS_G } from '../sim/gardien-parades.js';
import { creerDoigts } from './doigts.js';
import { tailleTete } from './gestuelle.js';
import { creerMembres } from './membres.js';
import { poseNeuve } from './pose.js';

const DEG = Math.PI / 180, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const mix = (a, b, u) => a + (b - a) * u;
const angle = (a) => { let d = a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
/** Une bosse : 0 en 0 et en 1, 1 au milieu. */
const bosse = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u));

/** Un ressort sans rebond, gardé dans R. */
function suivre(R, cle, cible, dt, w) {
  let x = R[cle] ?? cible, y = R[cle + 'V'] ?? 0;
  const n = Math.min(30, Math.ceil(dt * 120)), h = n ? dt / n : 0;
  for (let i = 0; i < n; i++) { y += (w * w * (cible - x) - 2 * w * y) * h; x += y * h; }
  R[cle] = x; R[cle + 'V'] = y;
  return x;
}

const JAMBE = 0.784, HANCHES = 0.893; // m : la jambe et la hauteur du milieu des hanches, le corps pour lequel tout est écrit
const PAUME = 0.095;                  // m : du poignet au creux de la main
const NUQUE = 52 * DEG;               // la tête renversée sur le buste, au plus

/**
 * Ses trois gardes, de loin à tout près (A : 0, 0,5, 1), et celle du face-à-face : le bassin (m), le dos et le bassin penchés, les mains
 * (de côté, haut, devant), l'écart des pieds, et de combien ses chevilles sont devant son aplomb (devant, m).
 * (26/12) Il était assis : les genoux pliés de 68°, les chevilles 12 cm devant le bassin, le dos presque droit, son poids sur les talons.
 * Le bassin est plus haut, le buste se penche, les pieds sont sous lui : 57° de genou et le poids 8 cm devant les chevilles, sur l'avant des
 * pieds. Dix gardiens de haut niveau, dans la garde qu'ils choisissent : 58° (Ibrahim et coll., 2020, PMC7739625). CORPS_G.pret, la hauteur
 * que la simulation lui donne, n'a pas changé : voir remonte.
 */
const LOIN = { h: 0.873, dos: 5, bassin: 2, main: [0.27, 0.86, 0.14], large: 0.13, devant: -0.035, talon: 2 };
const PRES = { h: 0.83, dos: 23, bassin: 11, main: [0.3, 0.93, 0.37], large: 0.17, devant: -0.02, talon: 6 };
const PRET = { h: 0.79, dos: 39, bassin: 21, main: [0.36, 0.85, 0.47], large: 0.215, devant: -0.015, talon: 9 };
const DUEL = { h: 0.75, dos: 37, bassin: 21, main: [0.57, 0.68, 0.42], large: 0.275, devant: -0.01, talon: 9 };
/**
 * (25/12) Arrêté, la balle loin : debout pour de vrai. Il gardait les deux genoux pliés à 40°, les chevilles 9 cm devant ses hanches (on
 * les posait là où devait aller l'avant de la semelle) : assis dans le vide, jusqu'à trois secondes après un but. Au bout d'`attend` s il
 * ramène ses pieds sous lui (à `pas` m près), l'un de `devant` m devant l'autre ; une jambe le porte, `tendu` de sa longueur, la hanche
 * sortie de ce côté, le bassin qui penche de l'autre (roulis, degrés) où le genou se relâche ; il change de jambe toutes les `change` s,
 * et ses mains pendent (main).
 */
const REPOS = { attend: 0.15, pas: 0.055, devant: 0.05, ouvre: 0.015, tendu: 0.985, hanche: 0.03, roulis: 5, epaules: 3, change: [5, 9], main: [0.245, 0.84, 0.07] };
/**
 * Les parades debout : le dos, le bassin (degrés), où va le genou de l'autre jambe, et de combien ses chevilles sont devant son aplomb (m :
 * celle du côté où il va, l'autre). (26/12 : elles étaient 11 à 15 cm devant ses hanches, le dos droit : il s'asseyait pour arrêter la balle.)
 */
const DEBOUT = {
  face: { dos: 28, bassin: 15, genou: 0, pied: [0.01, -0.02] }, haut: { dos: -5, bassin: -4, genou: 0, pied: [-0.03, -0.06] }, ramasse: { dos: 50, bassin: 30, genou: 0.75, pied: [0.1, -0.06] },
  fente: { dos: 32, bassin: 17, genou: 0.35, pied: [0.04, 0] }, pied: { dos: 18, bassin: 9, genou: 0.1, pied: [0, 0] }, croix: { dos: 27, bassin: 14, genou: 0.6, pied: [0.02, -0.02] },
};
/** La hauteur de son bassin dans une parade debout : la simulation le croit un peu plus bas en garde (CORPS_G.pret) que PRET ; l'écart s'efface quand il se baisse et quand il se dresse. */
const remonte = (y) => y + (PRET.h - CORPS_G.pret) * Math.min(lisse((y - 0.48) / (CORPS_G.pret - 0.48)), 1 - lisse((y - CORPS_G.pret) / (CORPS_G.debout - CORPS_G.pret)));
/** Les jambes d'un plongeon [cuisse, écart, genou, vrille, pointe] (degrés) : en l'air (haut, bas), puis au sol. S : celle du dessous. */
const VOL = { S: { haut: [8, 4, 24, 0, 46], bas: [34, 4, 62, 8, 34], sol: [26, 0, 40, 4, 34] }, O: { haut: [52, 16, 82, 14, 34], bas: [6, 20, 16, 6, 42], sol: [40, 10, 62, 6, 26] } };

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();

/** pose : creerPose(perso). */
export function creerCorpsGardien(perso, pose) {
  if (!pose) return null;
  const P = poseNeuve(), k = (pose.jambes[0].l1 + pose.jambes[0].l2) / JAMBE, mb = creerMembres(pose), doigts = creerDoigts(perso);
  P.hanches = V();
  const L = [{ i: 0, sg: 1 }, { i: 1, sg: -1 }], EP = ['leftarm', 'rightarm'], HA = ['leftupleg', 'rightupleg'];
  const A = V(), B = V(), H = V(), M = V(), d = V(), n = V(), pole = V(), pole2 = V(), tmp = V(), qF = Q(), qG = Q(), qB = Q(), qM = Q(), lieuT = V(), crane = perso.rig?.bones.get('head')?.obj;
  const o = corpsNeuf();
  // ses pieds dans le jeu : la cheville (x, z), le cap du pied ; en l'air : v (d'où, vers où, depuis quand, pour combien de temps)
  const pieds = [0, 1].map(() => ({ x: 0, z: 0, cap: 0, y: 0, tang: 0, v: null, V: { t: 0, T: 0.16, x0: 0, z0: 0, c0: 0, x1: 0, z1: 0, c1: 0, h: 0.04 } }));
  let R = {}, pos = null, pret = false, D = null, temps = Math.random() * 9, dernier = 0, vu = null;
  let arret = 0, change = 0, porte = 0, devant = 1; // depuis quand il est arrêté, quand il changera de jambe, celle qui le porte, le pied qui est devant
  const mains = [V(), V()], mains0 = [V(), V()], G0 = { bt: 0, br: 0, tl: 0, tt: 0, tr: 0, h: 0, x: 0, z: 0 };

  const versCorps = (x, z, out) => { const s = Math.sin(pos.cap), c = Math.cos(pos.cap), dx = x - pos.x, dz = z - pos.z; out.x = dx * c - dz * s; out.z = dx * s + dz * c; return out; };
  const versJeu = (x, z, out) => { const s = Math.sin(pos.cap), c = Math.cos(pos.cap); out.x = pos.x + x * c + z * s; out.z = pos.z - x * s + z * c; return out; };
  const pt = { x: 0, z: 0 };

  /** Il reprend la main sur son corps, les pieds là où ils sont affichés (repère du jeu : x, z de la cheville, lacet). */
  function commencer(affiches) {
    R = {}; pret = true; D = null;
    for (let i = 0; i < 2; i++) {
      const F = pieds[i], a = affiches[i];
      F.x = a.x; F.z = a.z; F.cap = a.lacet; F.y = Math.max(0, a.y - a.y0); F.tang = 0; F.v = null;
      if (F.y > 0.05) lever(F, F.x, F.z, F.cap, 0.12, 0.02);
    }
  }
  /** Reposé ailleurs d'un coup (l'engagement, la balle rendue) : debout dans sa garde, les deux pieds sous lui. Ceux d'avant sont restés là-bas. */
  function replacer(ici) {
    R = {}; pret = true; D = null; pos = ici;
    for (let i = 0; i < 2; i++) { const F = pieds[i], c = L[i].sg; versJeu(c * LOIN.large, LOIN.devant, pt); F.x = pt.x; F.z = pt.z; F.cap = pos.cap + c * 15 * DEG; F.y = F.tang = 0; F.v = null; }
  }
  function lever(F, x, z, cap, T, h) {
    const w = F.v = F.V; w.t = 0; w.T = Math.max(0.05, T); w.x0 = F.x; w.z0 = F.z; w.c0 = F.cap; w.x1 = x; w.z1 = z; w.c1 = F.cap + angle(cap - F.cap); w.h = h; w.y0 = F.y;
  }
  /** Les pieds avancent d'un pas de temps : celui qui est en l'air vers sa place. */
  function volPieds(dt) {
    for (const F of pieds) {
      const w = F.v; if (!w) { F.y = 0; continue; }
      w.t += dt; const u = clamp(w.t / w.T, 0, 1), e = u * u * (3 - 2 * u) * 0.75 + u * 0.25;
      F.x = mix(w.x0, w.x1, e); F.z = mix(w.z0, w.z1, e); F.cap = mix(w.c0, w.c1, e); F.y = w.h * Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.9 + (w.y0 ?? 0) * (1 - lisse(u * 2)); F.tang = 16 * DEG * bosse(u);
      if (u >= 1) { F.v = null; F.y = 0; F.x = w.x1; F.z = w.z1; F.cap = w.c1; F.tang = 0; }
    }
  }
  /**
   * Ses appuis : la place de chaque pied est sous lui, à `large` de l'axe. Trop loin de sa place, il fait un pas, et vise où le corps sera
   * quand il se posera. Un seul à la fois ; le pied du côté où il va part le premier.
   */
  function marcher(K, large, loin, dt, calme, r) {
    const s = Math.hypot(K.vx, K.vz), vl = K.vx * Math.cos(pos.cap) - K.vz * Math.sin(pos.cap);
    volPieds(dt);
    const T = clamp(0.21 - 0.022 * s, 0.125, 0.21), avance = T + 0.07;
    // (vers l'avant ou en arrière, il marche : ses pieds se rapprochent de l'axe)
    const l = large - 0.05 * lisse((s - Math.abs(vl)) / 1.5), px = (i) => L[i].sg * (l + r * (i === devant ? REPOS.ouvre : -REPOS.ouvre)), pz = (i) => loin + r * (i === devant ? 0.7 : -0.3) * REPOS.devant;
    let pire = -1, u = 1;
    for (let i = 0; i < 2; i++) {
      const F = pieds[i], c = L[i].sg, w = F.v;
      versJeu(px(i), pz(i), pt);
      const cap = pos.cap + c * 15 * DEG;
      if (w) {
        // en l'air, il vise encore ; plus il est près de se poser, moins il change
        const reste = w.T - w.t, r = Math.min(1, dt * 14) * (reste > 0.03 ? 1 : 0), x = pt.x + K.vx * (reste + 0.07), z = pt.z + K.vz * (reste + 0.07);
        w.x1 += (x - w.x1) * r; w.z1 += (z - w.z1) * r; continue;
      }
      const dx = pt.x - F.x, dz = pt.z - F.z, e = Math.hypot(dx, dz), a = Math.abs(angle(cap - F.cap));
      const lim = calme ? mix(mix(0.16, 0.1, lisse(s / 0.9)), REPOS.pas, r) : 0.1, du = Math.max(e / lim, a / 0.42) * (i === dernier ? 0.8 : 1) + (s > 0.3 && c * vl > 0.2 && pieds[1 - i].v == null ? 0.18 : 0);
      if (du > u) { u = du; pire = i; }
    }
    if (pire < 0) return;
    const autre = pieds[1 - pire].v, F = pieds[pire], c = L[pire].sg;
    if (autre && autre.t < autre.T * (s > 1.6 ? 0.72 : 0.95)) return;
    versJeu(px(pire), pz(pire), pt); dernier = pire;
    lever(F, pt.x + K.vx * avance, pt.z + K.vz * avance, pos.cap + c * 15 * DEG, T, 0.028 + 0.012 * Math.min(3, s));
  }

  /** Jusqu'où son bassin peut rester haut sans décoller un pied posé (m) : les jambes de côté, il descend. Vu un peu d'avance. */
  function hautMax(K) {
    let h = 9;
    for (let i = 0; i < 2; i++) { if (pieds[i].v) continue; versCorps(pieds[i].x - K.vx * 0.07, pieds[i].z - K.vz * 0.07, pt); const x = pt.x - L[i].sg * 0.09 * k, z = pt.z; h = Math.min(h, Math.sqrt(Math.max(0.3, 0.81 * k * k - x * x - z * z))); }
    return h;
  }
  /** À quelle hauteur est le milieu de ses hanches, en (x, z), quand la jambe i est tendue, le pied à plat là où il est (m). */
  function hautDebout(i, x, z) {
    const F = pieds[i], j = pose.jambes[i]; versCorps(F.x, F.z, pt); pose.versHanche(i, qB, H);
    const dx = x + H.x - pt.x, dz = z + H.z - pt.z, l = REPOS.tendu * (j.l1 + j.l2);
    return Math.sqrt(Math.max(0.3, l * l - dx * dx - dz * dz)) - j.avant.y - H.y;
  }
  /** La cheville i dans le corps, le pied à plat en (x, z) du jeu, levée de y, le talon levé de tang ; la jambe qui ne l'atteint pas lève le talon. Rend A et qF. */
  function planter(i, F, talon) {
    versCorps(F.x, F.z, pt); pose.lieu(HA[i], H);
    mb.planter(L[i], pt.x, pt.z, F.cap - pos.cap, Math.max(1e-3, talon + F.tang), H, A, qF); A.y += F.y;
  }
  const genouDe = (i, F, dedans, out) => { const l = F.cap - pos.cap - L[i].sg * 6 * DEG; return out.set(Math.sin(l) - L[i].sg * dedans, 0, Math.cos(l)); };
  function jambesPosees(talon, dedansO = 0, iO = 1) {
    for (let i = 0; i < 2; i++) { planter(i, pieds[i], talon); pose.jambe(i, A, genouDe(i, pieds[i], i === iO ? dedansO : 0, pole), qF); }
  }

  /** Une main : le creux de la paume en C (corps), les doigts vers d, la paume vers n, le coude vers pole ; ferme : ses doigts. */
  function poserMain(i, C, poids = 1) {
    d.normalize(); pose.mainVers(i, d, n.normalize(), qM);
    const g = k * pose.tailleMain; M.copy(C).addScaledVector(d, -PAUME * g).addScaledVector(n, -0.03 * g);
    pose.main(i, M, pole, qM, poids);
  }
  /** Les mains de la garde : les paumes vers la balle, les doigts vers le haut et le dehors ; détendues, elles pendent. */
  function mainsGarde(A0, ouvert) {
    for (let i = 0; i < 2; i++) {
      const sg = L[i].sg;
      d.set(sg * mix(0.05, 0.3, A0), mix(-0.92, 0.45, A0), mix(0.35, 0.75, A0)); n.set(-sg * mix(0.95, 0.3, A0), mix(0, 0.2, A0), mix(0.1, 0.9, A0));
      pole.set(sg * 0.75, -0.5, -0.6);
      poserMain(i, mains[i]);
      doigts?.vers(i, -0.55 * ouvert, 0, K1.dt);
    }
  }
  const K1 = { dt: 0 };

  /** Le regard : la tête tourne vers la balle, d'où que soit le corps ; couché, elle se redresse à moitié. roulis : celui du buste. */
  function regarder(b, w, dt, cou) {
    // (d'où il regarde : à peu près sa tête)
    const s = Math.sin(P.tr), c = Math.cos(P.tr), hx = P.hanches.x + 0.68 * s, hy = P.hanches.y + 0.68 * c, hz = P.hanches.z + 0.1;
    versCorps(b.x, b.z, pt);
    const dx = pt.x - hx, dy = b.y - hy, dz = pt.z - hz, D2 = Math.hypot(dx, dz);
    // (26/12 : la nuque ne se renverse pas de plus de NUQUE sur le buste ; les yeux font le reste)
    const lac = D2 > 0.15 ? clamp(Math.atan2(dx, dz), -75 * DEG, 75 * DEG) : R.hl ?? 0, tan = clamp(-Math.atan2(dy, Math.max(0.3, D2)), Math.max(-50 * DEG, P.tt - NUQUE), 55 * DEG);
    P.hl = suivre(R, 'hl', lac * w, dt, 17); P.ht = suivre(R, 'ht', tan * w + (cou ?? 0), dt, 15); P.hr = suivre(R, 'hr', P.tr * 0.62, dt, 16);
  }

  // ── la garde ──
  function garde(K, dt) {
    temps += dt;
    const s = Math.hypot(K.vx, K.vz), sn = Math.sin(pos.cap), cs = Math.cos(pos.cap), vf = K.vx * sn + K.vz * cs;
    const a = suivre(R, 'A', K.tient ? 0.12 : K.alerte, dt, 5), du = suivre(R, 'Du', K.tient ? 0 : K.duel, dt, 7), calme = 1 - lisse(s / 0.8);
    const u1 = clamp(a * 2, 0, 1), u2 = clamp(a * 2 - 1, 0, 1), de = (f) => mix(mix(mix(f(LOIN), f(PRES), u1), f(PRET), u2), f(DUEL), du * 0.9);
    const Hu = K.humeur ? humeur(K.humeur) : null, wH = Hu ? Hu.w : 0;
    // (26/12) la balle passe haut au-dessus de lui : il se redresse et la suit des yeux ; penché comme dans sa garde, sa nuque se cassait en arrière (84°)
    versCorps(K.regard.x, K.regard.z, pt); const leve = suivre(R, 'lv', lisse((Math.atan2(K.regard.y - 1.35 * k, Math.max(0.3, Math.hypot(pt.x, pt.z))) / DEG - 20) / 35), dt, 9), droit = 1 - 0.85 * leve;
    // il s'est chargé d'un côté : le poids sur cette jambe, l'épaule qui y va
    const q = suivre(R, 'q', K.charge ? K.charge.c * lisse(K.charge.t / 0.1) : 0, dt, 26), aq = Math.abs(q);
    // le petit saut, autour de l'instant de la frappe (x : les secondes depuis elle)
    let saut = 0, large = 0;
    if (K.saute != null) {
      const x = K.saute;
      saut = -0.022 * bosse((x + 0.17) / 0.09) + 0.052 * bosse((x + 0.1) / 0.13) - 0.06 * bosse((x - 0.02) / 0.2); large = 0.05 * lisse((x + 0.12) / 0.1);
      if (vu !== K.sauteT && x > -0.105) {
        vu = K.sauteT;
        for (let i = 0; i < 2; i++) { const F = pieds[i], c = L[i].sg; versJeu(c * (de((g) => g.large) + 0.05), de((g) => g.devant), pt); lever(F, pt.x + K.vx * 0.1, pt.z + K.vz * 0.1, pos.cap + c * 17 * DEG, 0.125, 0.035); }
      }
    } else vu = null;
    // au repos (REPOS) : r, 1 quand il l'est ; po, le côté de la jambe qui le porte
    if (s < 0.3 && a < 0.3 && !K.charge && K.saute == null) {
      if (!arret) { versCorps(pieds[0].x, pieds[0].z, pt); const z0 = pt.z; versCorps(pieds[1].x, pieds[1].z, pt); devant = z0 > pt.z ? 0 : 1; porte = 1 - devant; change = mix(...REPOS.change, Math.random()); }
      arret += dt; if (arret > change) { porte = 1 - porte; change = arret + mix(...REPOS.change, Math.random()); }
    } else arret = 0;
    const r = suivre(R, 'r', arret > REPOS.attend ? 1 : 0, dt, arret ? 7 : 16), po = suivre(R, 'po', L[porte].sg, dt, 3.4), sort = REPOS.hanche * r * po;
    marcher(K, de((g) => g.large) + large + 0.03 * aq, de((g) => g.devant), dt, a < 0.3, r);
    // il ne tient pas en place : le poids d'une jambe sur l'autre, et l'avant des pieds, plus vite quand la balle est près
    const vif = lisse((a - 0.35) / 0.4) * calme * (K.saute != null ? 0 : 1), danse = Math.sin(temps * (6.6 + 1.6 * a)), balance = Math.sin(temps * 1.25 + 1) * calme;
    const enAir = Math.max(pieds[0].v ? bosse(pieds[0].v.t / pieds[0].v.T) : 0, pieds[1].v ? bosse(pieds[1].v.t / pieds[1].v.T) : 0);
    const penL = clamp((K.aLat ?? 0) / 14, -1, 1), penF = clamp((K.aLong ?? 0) / 14, -1, 1);
    P.bl = suivre(R, 'bl', -q * 6 * DEG, dt, 16); P.bt = suivre(R, 'bt', (de((g) => g.bassin) * droit + 3 * penF) * DEG, dt, 11); P.br = suivre(R, 'br', (3 * q + 4 * penL - REPOS.roulis * r * po) * DEG, dt, 16);
    const x = k * (suivre(R, 'px', 0.02 * balance * (1 - 0.5 * a) * (1 - r) + 0.075 * q, dt, 15) + sort), z = k * suivre(R, 'pz', -0.012 - 0.05 * a * droit, dt, 12);
    let haut = Math.min(hautMax(K) / k, mix(de((g) => g.h), Math.max(LOIN.h, de((g) => g.h)), 0.7 * leve));
    if (r > 0.01) { pose.orienter(P.bl, P.bt, P.br, qB); haut = mix(haut, mix(hautDebout(1, x, z), hautDebout(0, x, z), 0.5 + 0.5 * po) / k, r); }
    P.hanches.set(x, k * (suivre(R, 'h', haut - 0.035 * aq - 0.04 * wH * (Hu?.bas ?? 0), dt, 16) + saut + 0.011 * vif * danse - 0.012 * enAir * calme * (1 - r) + 0.01 * enAir * (1 - calme)), z);
    P.tl = suivre(R, 'tl', (Hu?.lacet ?? 0) * wH * DEG, dt, 9);
    P.tt = suivre(R, 'tt', mix(de((g) => g.dos) * droit + 6 * penF + clamp(vf, -2, 2) * 1.5, Hu?.dos ?? 0, wH) * DEG, dt, 11) + 0.9 * DEG * Math.sin(temps * 1.9) * calme;
    P.tr = suivre(R, 'tr', (12 * q + 8 * penL + 1.5 * balance + REPOS.epaules * r * po) * DEG, dt, 17);
    regarder(K.regard, 1 - 0.8 * wH * (Hu?.baisse ? 1 : 0), dt, (Hu?.baisse ?? 0) * wH * DEG); P.hl += (Hu?.non ?? 0) * wH * DEG;
    // les bras : ceux de la garde ; en marchant droit, ils balancent un peu ; ils traînent derrière le corps qui part
    const m0 = [0, 1, 2].map((j) => mix(de((g) => g.main[j]), REPOS.main[j], r));
    for (let i = 0; i < 2; i++) {
      const sg = L[i].sg, F = pieds[i], pas = F.v ? bosse(F.v.t / F.v.T) : 0;
      let x = sg * m0[0] + 0.1 * q + (sg * q > 0 ? 0.08 * q : 0), y = m0[1] + 0.012 * danse * vif * sg + (sg * q > 0 ? -0.04 : 0.05) * aq + 0.35 * saut, z = m0[2] - 0.1 * pas * clamp(Math.abs(vf), 0, 1.5) * (1 - a);
      if (Hu) { const h = Hu.main[i]; x = mix(x, sg * h[0], wH); y = mix(y, h[1], wH); z = mix(z, h[2], wH); }
      mains[i].set(k * suivre(R, `mx${i}`, x + sort, dt, 15), k * suivre(R, `my${i}`, y, dt, 15), k * suivre(R, `mz${i}`, z, dt, 15));
    }
    pose.poser(P);
    jambesPosees(suivre(R, 'ta', (de((g) => g.talon) + 7 * vif * (0.5 + 0.5 * danse)) * DEG * (K.saute != null && K.saute > 0.02 ? 0.4 : 1), dt, 20));
    if (K.tient) { for (let i = 0; i < 2; i++) { const sg = L[i].sg; mains[i].set(sg * 0.12 * k, 1.12 * k, 0.3 * k); d.set(-sg * 0.25, 0.7, 0.6); n.set(-sg * 0.9, 0, 0.1); pole.set(sg * 0.7, -0.7, -0.2); poserMain(i, mains[i]); doigts?.vers(i, 0.05, 0, dt); } } else if (Hu && wH > 0.02) mainsHumeur(Hu, wH, a); else mainsGarde(lisse(a / 0.5), a);
  }

  // ── une parade ──
  function parade(K, dt) {
    const t = K.t, { T, c } = K.D, neuf = K.D !== D, S = c > 0 ? 0 : 1, O = 1 - S, plonge = K.D.nom === 'plongeon';
    if (neuf) {
      D = K.D; for (let i = 0; i < 2; i++) mains0[i].copy(mains[i]);
      G0.bt = P.bt; G0.br = P.br; G0.tl = P.tl; G0.tt = P.tt; G0.tr = P.tr; G0.h = P.hanches.y; G0.x = P.hanches.x; G0.z = P.hanches.z; G0.bl = P.bl;
    }
    corpsParade(D, t, o);
    const u = clamp(t / T, 0, 1), w0 = lisse(t / Math.min(0.12, T)), rend = plonge ? 0 : lisse((t - D.Tr) / (D.fin - D.Tr)), w = lisse(u * 1.15) * (1 - rend);
    // (une balle à hauteur de tête : il se dresse sur ses jambes pour elle ; la simulation, qui ne regarde que ses mains, le laissait assis dessous)
    const haut = plonge ? o.y : D.nom === 'haut' ? Math.max(remonte(o.y), mix(PRET.h, HANCHES - 0.015, w)) : remonte(o.y);
    P.hanches.set(mix(G0.x, 0, w0), k * haut, mix(G0.z, plonge ? 0 : -0.05 * k, w0));
    P.hanches.y = mix(G0.h, P.hanches.y, w0);
    if (plonge) {
      const F = o.sol, fl = lisse((t - 0.5 * T) / (0.7 * T));
      P.bl = mix(G0.bl, c * 9 * DEG * (1 - F), w0); P.bt = mix(G0.bt, (4 - 3 * F) * DEG, w0); P.br = mix(G0.br, c * o.r * 0.9, w0);
      P.tl = mix(G0.tl, c * -5 * DEG * fl, w0); P.tt = mix(G0.tt, mix(9, 14, F) * DEG, w0); P.tr = mix(G0.tr, c * o.r, w0);
    } else {
      const E = DEBOUT[D.nom], fin = PRET;
      P.bl = mix(G0.bl, 0, w0); P.bt = mix(mix(G0.bt, fin.bassin * DEG, rend), E.bassin * DEG, w); P.br = mix(mix(G0.br, 0, rend), c * o.r * 0.4, w);
      P.tl = mix(G0.tl, 0, w0); P.tt = mix(mix(G0.tt, fin.dos * DEG, rend), E.dos * DEG, w); P.tr = mix(mix(G0.tr, 0, rend), c * o.r, w);
    }
    regarder(K.b, 1, dt);
    pose.poser(P);
    if (plonge) jambesPlongeon(t, S, O, dt); else jambesDebout(t, S, O, dt, K, w);
    mainsParade(t, S, O, dt, K, plonge, w0, rend);
  }

  /** Les jambes d'une parade debout : le pied qui va se poser (ou qui va à la balle), l'autre qui pousse. */
  function jambesDebout(t, S, O, dt, K, w) {
    const { T, c, nom } = D, E = DEBOUT[nom], FS = pieds[S], FO = pieds[O];
    if (D.pasFait !== K.id) {
      D.pasFait = K.id;
      // où il sera à l'instant de la balle : ses deux pieds sous lui, à la largeur de cette parade
      const lS = nom === 'fente' ? 0.42 : nom === 'croix' ? 0.5 : nom === 'ramasse' ? 0.14 : 0.2, lO = nom === 'croix' ? 0.34 : nom === 'ramasse' ? 0.12 : 0.2;
      const px = D.S - o.x, pz = D.F - o.z;
      if (nom !== 'pied') { versJeu(c * (px + lS), pz + E.pied[0], pt); if (Math.hypot(pt.x - FS.x, pt.z - FS.z) > 0.07) lever(FS, pt.x, pt.z, pos.cap + c * (nom === 'fente' ? 38 : 16) * DEG, Math.min(0.2, T * 0.9), 0.04); }
      versJeu(c * (px - lO), pz + E.pied[1], pt);
      D.suit = { x: pt.x, z: pt.z, a: nom === 'fente' || nom === 'croix' ? 0.35 : 0.12 };
    }
    if (D.suit && t > 0.5 * T && !FO.v && !(FS.v && FS.v.t < 0.6 * FS.v.T)) { if (Math.hypot(D.suit.x - FO.x, D.suit.z - FO.z) > D.suit.a) lever(FO, D.suit.x, D.suit.z, pos.cap - c * 16 * DEG, 0.16, 0.035); D.suit = null; }
    if (t > D.Tr) marcher(K, PRET.large, PRET.devant, dt, false, 0); else volPieds(dt);
    // au-dessus de la tête : il décolle, un genou monte
    const debout = HANCHES * k, haut = nom === 'haut' ? Math.max(0, P.hanches.y - debout - 0.02) : 0;
    for (let i = 0; i < 2; i++) {
      planter(i, pieds[i], (nom === 'haut' ? mix(PRET.talon, 6 + 36 * lisse((D.Y - 1.7) / 0.3), w) : nom === 'ramasse' && i === O ? mix(PRET.talon, 52, w) : PRET.talon) * DEG);
      A.y += haut * 0.9; genouDe(i, pieds[i], i === O ? E.genou * w : 0, pole);
      if (nom === 'ramasse' && i === O) pole.y -= 0.9 * w;
      if (nom === 'haut' && i === O) { const m = w * lisse((D.Y - 1.6) / 0.25); A.y += 0.24 * m; A.z += 0.1 * m; }
      if (nom === 'pied' && i === S) {
        // la jambe part toute seule vers la balle, l'intérieur du pied ouvert
        B.set(c * (D.L - D.S), Math.max(0.1, D.Y) * k, 0.3 * k); A.lerp(B, w); qG.setFromAxisAngle(tmp.set(0, 1, 0), c * 55 * DEG); qF.slerp(qG, w); pole.lerp(tmp.set(c * 0.8, 0.3, 0.6), w);
        if (w > 0.4) { versJeu(A.x, A.z, pt); pieds[S].x = pt.x; pieds[S].z = pt.z + 0; pieds[S].cap = pos.cap + c * 30 * DEG; pieds[S].v = null; }
      }
      pose.jambe(i, A, pole, qF);
    }
  }
  /** Les jambes d'un plongeon : posées là où elles poussent, puis en l'air (la jambe du dessus monte), puis au sol, à demi pliées. */
  function jambesPlongeon(t, S, O, dt) {
    const { T, Tl, yc } = D, h = clamp((yc - 0.42) / 0.3, 0, 1); volPieds(dt);
    pose.bassin(qB);
    // (haut, la jambe du côté où il part pousse la dernière ; au ras du sol, c'est l'autre, et la première se dérobe)
    const partS = T * mix(0.35, 0.8, h), partO = T * mix(0.82, 0.38, h), sol = lisse((t - Tl + 0.05) / 0.22);
    for (const r of ['S', 'O']) {
      const i = r === 'S' ? S : O, part = r === 'S' ? partS : partO, w = lisse((t - part) / 0.13), J = VOL[r];
      planter(i, pieds[i], mix(12, 58, clamp(t / Math.max(0.05, part), 0, 1)) * DEG); genouDe(i, pieds[i], 0, pole);
      if (w > 0) {
        const Ag = J.haut.map((x, j) => mix(mix(J.bas[j], x, h), J.sol[j], sol) * DEG);
        // (en l'air, les jambes traînent : elles finissent leur geste)
        Ag[0] += 0.14 * Math.sin((t - part) * 9) * (1 - sol);
        mb.axes(L[i], qB); mb.os(Ag); pose.lieu(HA[i], H);
        const j = pose.jambes[i]; B.copy(H).addScaledVector(mb.u, j.l1).addScaledVector(mb.s, j.l2); pole2.copy(mb.p); mb.piedLibre(L[i], Ag[4], qG);
        const bas = (r === 'S' ? 0.075 : 0.13) * k; if (B.y < bas) B.y = bas;
        A.lerp(B, w); pole.lerp(pole2, w); qF.slerp(qG, w);
      }
      pose.jambe(i, A, pole, qF);
    }
  }
  /** Les mains d'une parade : là où la simulation les a mises, les paumes vers la balle, les doigts au bout du geste. */
  function mainsParade(t, S, O, dt, K, plonge, w0, rend) {
    const { T, c, nom, une } = D, tenu = D.capte != null && t > D.capte, u = lisse(clamp(t / T, 0, 1));
    for (const r of ['S', 'O']) {
      const i = r === 'S' ? S : O, sg = L[i].sg, q = r === 'S' ? o.mS : o.mO;
      B.set(c * q.x * k, q.y * k, q.z * k);
      // (la balle est partie : les mains se rouvrent, chacune de son côté, comme dans sa garde)
      if (rend > 0 && !tenu) B.lerp(tmp.set(sg * PRET.main[0] * k, PRET.main[1] * k, PRET.main[2] * k), rend);
      mains[i].copy(mains0[i]).lerp(B, w0);
      pose.lieu(EP[i], H); tmp.copy(mains[i]).sub(H);
      const eq = une && ((une === 'S') !== (r === 'S')), l = tmp.length(), long = 0.6 * k;
      if (plonge && !tenu && !eq && l < long) {
        // (lancé, ses bras restent tendus : la main file devant l'épaule, le long du corps qui vole, puis sur l'herbe)
        const g = lisse((t - 0.7 * T) / (0.45 * T + 0.05));
        if (g > 0) { tmp.normalize().multiplyScalar(0.45).add(pole2.set(c * Math.sin(o.r + 0.12), Math.cos(o.r + 0.12), 0.18).multiplyScalar(0.55)).normalize().multiplyScalar(mix(l, long, g)).add(H); mains[i].lerp(tmp, g); mains[i].y = Math.max(0.06 * k, mains[i].y); tmp.copy(mains[i]).sub(H); }
      }
      tmp.normalize();
      // les doigts prolongent le bras ; de face ils montent, au ras du sol ils descendent
      const bas = nom === 'ramasse' || (nom === 'fente' && D.Y < 0.5) || (nom === 'croix' && r === 'S');
      if (plonge) d.copy(tmp).lerp(pole2.set(0, 0.35, 0.2), 0.15); else if (bas) d.set(sg * 0.12, -0.95, 0.35); else if (nom === 'croix' || nom === 'pied') d.set(sg * 0.8, -0.35, 0.3); else d.set(-sg * 0.12, 0.95, 0.2);
      d.lerp(pole2.set(sg * 0.25, 0.5, 0.75), 1 - u).normalize();
      // la paume regarde la balle qui vient, un peu vers l'autre main
      n.set(K.b.x, K.b.y, K.b.z); versCorps(K.b.x, K.b.z, pt); n.set(pt.x - mains[i].x, K.b.y - mains[i].y, pt.z - mains[i].z);
      if (n.lengthSq() < 0.03 || t > T) n.set(-sg * 0.25, bas ? 0.4 : 0.05, 1);
      n.normalize().lerp(pole2.set(-sg * 0.5, 0, 0.85), eq ? 0.8 : 0.3);
      // le coude : dehors et vers le bas ; couché, celui du dessus vers le ciel, celui du dessous devant
      if (plonge) { const s = Math.sin(o.r), cr = Math.cos(o.r); if (r === 'O') pole.set(-c * cr, s, 0.15); else pole.set(c * cr * 0.6, -s * 0.5, 0.9); } else pole.set(sg * 0.7, -0.6, -0.35);
      poserMain(i, mains[i]);
      doigts?.vers(i, tenu ? 0.1 : eq ? -0.2 : -0.85, 0, dt);
    }
  }

  // ── après la balle ──
  /** Ses attitudes : ce que font le dos, la tête (baisse, degrés ; négatif : le menton haut) et les mains (de côté, haut, devant), quand (t0 : elle monte, tient, rend). */
  const HUMEURS = {
    poing: { monte: 0.16, tient: 0.55, rend: 0.3, dos: 14, baisse: 0, bas: 0.6, main: (t, i) => (i ? [0.24, 1.02 + 0.13 * Math.exp(-t * 3) * Math.cos(t * 19), 0.33] : [0.27, 0.98, 0.27]), ferme: [0.9, 1] },
    // (le plan de coupe, sim/coupe.js : la télé est sur lui) il tire son poing du front à la hanche, deux fois, et tout son corps descend avec lui
    rage: { monte: 0.13, tient: 1.05, rend: 0.3, dos: 2, baisse: -8, bas: -0.3, coup: (t) => bosse((t - 0.25) / 0.34) + 0.7 * bosse((t - 0.8) / 0.32), main: (t, i, c) => { const y = tirer(t, 0.28, 1.7, 1.04) + tirer(t - 0.58, 0.24, 1.46, 1.04) - 1.04, h = lisse((y - 1.04) / 0.5), k = (c > 0) === (i === 0) ? 1 : 0.42; return [0.31 - 0.05 * h, mix(1.02, y, k), 0.26 + 0.1 * k * h]; }, ferme: [1, 1] },
    crie: { monte: 0.22, tient: 1, rend: 0.35, dos: 6, baisse: 0, lacet: 14, main: (t, i, c) => ((c > 0) === (i === 0) ? [0.5 + 0.03 * Math.sin(t * 11), 1.24, 0.42] : [0.27, 1.0, 0.2]), ferme: [0, 0], index: 1 },
    // (un coup franc : rendu/gardien-humeurs.js) il les pousse d'un bras, du côté c, à grands gestes, l'autre main près de la bouche ; v : ils y sont, sa paume les arrête
    mur: { monte: 0.24, tient: 5, rend: 0.3, dos: 0, baisse: 0, bas: -0.35, lacet: 9, main: (t, i, c, v) => { if ((c > 0) !== (i === 0)) return [mix(0.13, 0.3, v), mix(1.47, 1.0, v), mix(0.2, 0.22, v)]; const p = 0.5 - 0.5 * Math.cos(t * 11.5); return [mix(0.46 + 0.29 * p, 0.33, v), mix(1.34 + 0.08 * p, 1.36, v), mix(0.36 - 0.16 * p, 0.5, v)]; }, ferme: [-0.15, -0.15] },
    bravo: { monte: 0.24, tient: 1.7, rend: 0.45, dos: -4, baisse: 0, main: (t, i) => [0.36 + 0.02 * Math.sin(t * 5 + i), 1.74 + 0.05 * Math.sin(t * 6.5 + i * 2), 0.12], ferme: [0.95, 0.95] },
    battu: { monte: 0.45, tient: 2.4, rend: 0.6, dos: 24, baisse: 30, non: 11, main: () => [0.24, 0.93, 0.06], ferme: [0.2, 0.2] },
    tete: { monte: 0.4, tient: 1.5, rend: 0.5, dos: 3, baisse: 8, non: 7, main: () => [0.13, 1.58, 0.02], ferme: [-0.2, -0.2] },
    tape: { monte: 0.2, tient: 0.9, rend: 0.3, dos: 12, baisse: 0, main: (t, i) => { const x = 0.05 + 0.13 * Math.abs(Math.sin(t * 8.5)); return [x, 1.12, 0.36 + (i ? 0.01 : 0)]; }, ferme: [-0.3, -0.3] },
  };
  /** Un poing qu'on monte (haut, m) en 0,7 T s et qu'on ramène d'un coup sec (bas, m), avec le petit rebond du bras qui s'arrête. */
  function tirer(t, T, haut, bas) {
    if (t <= 0) return bas;
    const d = t - 1.45 * T; return mix(mix(bas, haut, lisse(t / (0.7 * T))), bas, lisse((t - T) / (0.45 * T))) + (d > 0 ? 0.05 * Math.exp(-d * 9) * Math.sin(d * 34) : 0);
  }
  const Hs = { w: 0, non: 0, dos: 0, baisse: 0, bas: 0, lacet: 0, main: [null, null], N: null, c: 1 };
  function humeur(X) {
    const N = HUMEURS[X.nom]; if (!N || X.t < 0) return null;
    const w = lisse(X.t / N.monte) * (1 - lisse((X.t - N.monte - N.tient) / N.rend)) * (X.k ?? 1); if (w <= 0) return null;
    const h = N.coup?.(X.t) ?? 0; // (un coup sec : le dos, la tête et les hanches y vont aussi)
    Hs.w = w; Hs.dos = N.dos + 15 * h; Hs.baisse = N.baisse + 12 * h; Hs.bas = (N.bas ?? 0) + 1.7 * h; Hs.lacet = ((N.lacet ?? 0) + 9 * h) * (X.c ?? 1); Hs.N = N; Hs.nom = X.nom; Hs.c = X.c ?? 1; Hs.non = (N.non ?? 0) * Math.sin(X.t * 5.4) * bosse((X.t - 0.5) / 1.9);
    for (let i = 0; i < 2; i++) Hs.main[i] = N.main(X.t, i, X.c ?? 1, lisse(X.v ?? 0));
    Hs.v = lisse(X.v ?? 0);
    return Hs;
  }
  function mainsHumeur(U, w, a) {
    for (let i = 0; i < 2; i++) {
      const sg = L[i].sg, montre = U.nom === 'crie' && (U.c > 0) === (i === 0), g = lisse(a / 0.5);
      d.set(sg * mix(0.05, 0.3, g), mix(-0.92, 0.45, g), mix(0.35, 0.75, g)); n.set(-sg * mix(0.95, 0.3, g), mix(0, 0.2, g), mix(0.1, 0.9, g)); pole.set(sg * 0.75, -0.5, -0.6);
      if (U.nom === 'battu') { tmp.set(-sg * 0.45, -0.35, 0.8); pole2.set(-sg * 0.9, 0, -0.1); B.set(sg * 0.95, 0.05, -0.45); } // (les mains sur les hanches, les coudes dehors)
      else if (U.nom === 'tete') {
        // (24/12 : posées sur le crâne, où qu'il aille et quelle que soit sa taille ; à une place fixe du corps, elles étaient tombées sur son cou avec le nouveau corps)
        pose.orienter(P.hl, P.ht, P.hr, qB); pose.lieu('head', H);
        lieuT.set(sg * 0.06, 0.236, -0.015).multiplyScalar(tailleTete(crane)).applyQuaternion(qB).add(H).lerp(mains[i], 1 - w);
        tmp.set(-sg * 0.78, 0.12, -0.42).applyQuaternion(qB); pole2.set(-sg * 0.34, -0.93, 0.15).applyQuaternion(qB); B.set(sg * 0.95, -0.1, 0.25);
      }
      else if (U.nom === 'bravo') { tmp.set(-sg * 0.1, 0.98, 0.1); pole2.set(-sg * 0.35, 0, 0.9); B.set(sg * 0.95, -0.1, 0.1); }
      else if (U.nom === 'tape') { tmp.set(-sg * 0.1, 0.75, 0.6); pole2.set(-sg, 0, 0.1); B.set(sg * 0.85, -0.5, -0.2); }
      else if (U.nom === 'mur') {
        // (il pousse l'air de côté, la paume dehors ; puis la paume vers eux, les doigts au ciel ; l'autre en porte-voix, puis basse)
        if ((U.c > 0) === (i === 0)) { tmp.set(sg * mix(0.35, 0, U.v), mix(0.72, 0.97, U.v), mix(0.45, 0.22, U.v)); pole2.set(sg * mix(0.85, 0.05, U.v), mix(-0.3, -0.1, U.v), mix(0.25, 1, U.v)); B.set(sg * 0.35, -0.92, -0.2); }
        else { tmp.set(-sg * mix(0.15, 0.2, U.v), mix(0.95, 0.4, U.v), mix(0.3, 0.8, U.v)); pole2.set(-sg * mix(0.75, 0.9, U.v), mix(0, -0.2, U.v), mix(0.6, 0.1, U.v)); B.set(sg * mix(0.4, 0.8, U.v), mix(-0.95, -0.6, U.v), -0.1); }
      }
      else if (montre) { tmp.set(sg * 0.6, 0.12, 0.8); pole2.set(-sg * 0.2, -1, 0); B.set(sg * 0.4, -0.85, -0.2); }
      else { tmp.set(-sg * 0.2, 0.75, 0.6); pole2.set(-sg * 0.8, -0.1, -0.5); B.set(sg * 0.6, -0.8, -0.3); }
      d.lerp(tmp, w); n.lerp(pole2, w); pole.lerp(B, w);
      poserMain(i, U.nom === 'tete' ? lieuT : mains[i]);
      doigts?.vers(i, mix(-0.55 * a, U.N.ferme[i] ?? 0, w) + (montre ? 0.9 * w : 0), montre ? w : 0, K1.dt);
    }
  }

  return {
    P, pieds, mains, commencer, replacer,
    get pret() { return pret; },
    /** Il ne dessine plus : la course ou une capture prend la main. */
    lacher() { pret = false; D = null; if (doigts) for (let i = 0; i < 2; i++) doigts.vers(i, 0, 0, 0); },
    doigts,
    /**
     * K : { D (la parade, ou null : la garde), t (s), id, pos { x, z, cap }, vx, vz, aLat, aLong, b (la balle affichée), regard, alerte, duel (0 à 1), saute (s
     * depuis la frappe, ou null), sauteT, charge { c, t }, tient, humeur { nom, t, c, k } (rendu/gardien-humeurs.js) }
     */
    maj(K, dt) {
      pos = K.pos; K1.dt = dt;
      if (K.D) { parade(K, dt); return; }
      if (D) {
        // une parade debout s'achève : la garde repart exactement d'où elle est
        D = null; R = { h: P.hanches.y / k, px: P.hanches.x / k, pz: P.hanches.z / k, bl: P.bl, bt: P.bt, br: P.br, tl: P.tl, tt: P.tt, tr: P.tr, hl: R.hl, ht: R.ht, hr: R.hr, A: 0.9 };
        for (let i = 0; i < 2; i++) { R[`mx${i}`] = mains[i].x / k; R[`my${i}`] = mains[i].y / k; R[`mz${i}`] = mains[i].z / k; }
      }
      garde(K, dt);
    },
  };
}
