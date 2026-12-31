// L'état d'animation d'un joueur, lu dans la simulation (bola-app#26) : ce que rendu/animateur.js reçoit à chaque
// image. Une seule fonction pour la page (match.js) et pour le banc d'animation (tools/jeu-banc-anim.ts) : le banc
// mesure exactement ce que la page montre. Sans three ; aucune allocation par image (l'objet e et ses sous-objets
// sont gardés dans cache).
import { FINS } from '../sim/fete.js';
import { mainsSurBalle } from '../sim/gardien.js';
import { RELEVE, corpsNeuf, corpsParade } from '../sim/gardien-parades.js';
import { butDe } from '../sim/constantes.js';
import { vitesseVoulue } from '../sim/corps.js';
import { enGarde } from '../sim/garde.js';
import { PLAN2 } from './camera.js';
import { humeurDe } from './gardien-humeurs.js';
import { dansLeMur } from './mur.js';
import { foulee, reflexeDe } from './reflexes.js';
import { ailleurs, gesteLibre, vieDe } from './vie.js';

const GESTES = new Set(['geste', 'sol', 'releve', 'pivot']), lu = corpsNeuf();

/**
 * M : le monde ; j : le joueur ; I : sa position interpolée { x, z, cap } ; porteur : le porteur (ou null) ;
 * balle : la balle affichée { x, y, z } (son centre), rayon : son rayon affiché, dy : la hauteur en plus de son centre par
 * rapport à la simulation (match.js) ; cache : un objet propre au joueur.
 */
/** Où regarde chacun pendant une fête (sim/fete.js) : le buteur, nous ; ses partenaires, lui ; les battus, la balle. */
function regardFete(M, j, out) {
  const F = M.fete, N = FINS[F.nom], B = M.joueurs[F.j];
  // (25/12) à deux : ils se regardent en courant l'un vers l'autre ; celui qui porte lève ensuite les yeux vers lui
  // (sur son dos, ils nous regardent tous les deux)
  if (F.duo && N.duo.dos && F.etape >= 2 && (j === B || j.g?.type === 'fete')) { out.x = F.cx; out.z = F.cz; out.y = N.h + 0.1; return out; }
  if (F.duo && !N.duo.dos && (j.i === F.duo.i || (j === B && F.etape < 2))) { const q = M.joueurs[j === B ? F.duo.i : B.i].p; out.x = q.x; out.z = q.z; out.y = F.etape < 2 ? 1.55 : 1.85; return out; }
  if (j === B) {
    // (il court dos à nous : il regarde devant lui)
    const face = F.etape >= 2 || Math.cos(F.cam - F.h) > 0.3;
    // (le nom dans le dos, 24/12 : après le changement de plan, la caméra est devant lui)
    if (N.dos && F.etape === 3 && F.tE > PLAN2.de) { out.x = F.fx + 3 * Math.sin(F.face); out.z = F.fz + 3 * Math.cos(F.face); out.y = 1.58; return out; }
    out.x = F.etape === 0 ? M.balle.p.x : face ? F.cx : j.p.x + 6 * F.ux; out.z = F.etape === 0 ? M.balle.p.z : face ? F.cz : j.p.z + 6 * F.uz; out.y = F.etape === 0 ? M.balle.p.y : face ? N.h : 1.6;
  } else if (j.e === B.e && N.avec?.debout && j.humeur?.nom === F.nom) { out.x = F.cx; out.z = F.cz; out.y = N.h; // (le même geste que lui, les yeux au même endroit)
  } else if (j.e === B.e) { const q = j.int?.regard ?? B.p; out.x = q.x; out.z = q.z; out.y = F.etape < 2 ? 1.55 : N.aGenoux ? 0.98 : N.avec?.assis ? 0.85 : 1.55; }
  else { const va = !!j._fete?.part, q = va ? j._fete.reg : M.balle.p; out.x = q.x; out.z = q.z; out.y = va ? 0.2 : M.balle.p.y; } // (il s'en va : les yeux par terre)
  return out;
}

/** Les partenaires qui tiennent déjà le buteur j, un de chaque côté (celui de derrière reste derrière). */
function partenairesSurLui(M, j, I, out) {
  const cs = Math.cos(I.cap), sn = Math.sin(I.cap), D = out.d, V = out.vient;
  out.i[0] = out.i[1] = -1; D[0] = D[1] = 9; V[0] = V[1] = 0;
  if (M.fete.duo && j.tient != null) return out; // (il est dans les bras d'un autre)
  const milieu = M.fete.milieu != null; if (milieu && M.fete.j === j.i) return out; // (la photo : il est à genoux devant eux)
  for (const C of M.fete.copains ?? []) {
    if (C.i === j.i || (C.suit && !FINS[M.fete.nom].aGenoux && !milieu)) continue; // (24/12 : à la barque, au berceau, chacun à sa place ; à plat ventre, il les prend par le cou)
    const o = M.joueurs[C.i], dx = o.p.x - j.p.x, dz = o.p.z - j.p.z, l = dx * cs - dz * sn, f = dx * sn + dz * cs, d = Math.hypot(dx, dz), i = l > 0 ? 0 : 1;
    // (il arrive à sa place de ce côté-là : le bras se lève et le laisse passer dessous ; 23/12)
    // (24/12 : pas tant que l'autre attend à un mètre qu'il ait fini son geste : le bras restait à moitié levé)
    if (!C.la && !(M.fete.t < C.arrive - 0.55)) { const cote = Math.sin(M.fete.face + C.a - I.cap); if (d < 1.5 && Math.abs(cote) > 0.5) { const q = cote > 0 ? 0 : 1; V[q] = Math.max(V[q], Math.min(1, (1.5 - d) / 0.5)); } }
    if (!C.la || Math.abs(l) < 0.34 || f < -0.55 || d > 0.95 || d >= D[i]) continue;
    out.i[i] = C.i; D[i] = d;
  }
  return out;
}

/**
 * (26/12) Derrière le buteur, les bras autour de lui : les copains qui le tiennent déjà par le côté, un à ma gauche, un à ma droite. Ma main
 * va sur l'épaule de celui-là, pas sur celle du buteur, où il a déjà la tête : mon avant-bras lui barrait le visage.
 */
function voisinsDuButeur(M, j, I, lui, out) {
  const cs = Math.cos(I.cap), sn = Math.sin(I.cap); out.i[0] = out.i[1] = -1; let d0 = 9, d1 = 9;
  for (const C of M.fete?.copains ?? []) {
    if (!C.la || C.i === j.i || C.i === lui) continue;
    const o = M.joueurs[C.i], dx = o.p.x - I.x, dz = o.p.z - I.z, l = dx * cs - dz * sn, d = Math.hypot(dx, dz); if (Math.abs(l) < 0.2 || d > 0.95) continue;
    if (l > 0 && d < d0) { d0 = d; out.i[0] = C.i; } else if (l < 0 && d < d1) { d1 = d; out.i[1] = C.i; }
  }
  return out;
}

/** La demi-épaisseur d'un buste dans une direction : 25 cm d'une épaule à l'axe, 15 cm de la poitrine à l'axe. */
const demiCorps = (cap, nx, nz) => Math.hypot(0.25 * (nx * Math.cos(cap) - nz * Math.sin(cap)), 0.15 * (nx * Math.sin(cap) + nz * Math.cos(cap)));

/** Les captures d'un amorti que rien n'a préparé (la jambe levée, stall, seulement si la balle est molle). */
const AMORTIS = new Set(['chest', 'knee', 'knee_l']);

export function etatAnim(M, j, I, porteur, balle, cache, rayon = 0.11, dy = 0) {
  const e = (cache.e ??= { geste: null, appui: null, touche: null, choc: null, contact: null });
  e.rayon = rayon; e.dy = dy;
  const g = j.g;
  e.vx = j.v.x; e.vz = j.v.z; e.cap = I.cap; e.phase = j.phase; e.balle = porteur === j; e.mode = j.mode;
  e.auJeu = !!j.auJeu && j.mode === 'loco'; // (26/12) sans hâte, il se replace face au jeu (sim/corps.js, CORPS.calme)
  e.las = M.effectif && !j.gardien ? Math.max(0, Math.min(1, (0.7 - j.souffle) / 0.5)) : 0; // (23/12) le souffle court se voit (demarche.js)
  e.aLong = j.aLong; e.aLat = j.aLat; e.d = j.d; e.regard = M.balle.p; e.pos = I; e.boule = balle;
  e.vient = porteur === j || M.balle.recepteur === j.i; // (23/12) elle est à lui, ou elle vient : il ne la quitte pas des yeux (yeux.js)
  // (22/12) le gardien qui tient la balle : quelles mains la tiennent ; il regarde celui à qui il va la donner
  e.mains = j.gardien ? mainsSurBalle(j, M.balle) : null;
  if (e.mains && j.int?.regard) e.regard = j.int.regard;
  if (M.fete) e.regard = regardFete(M, j, (cache.reg ??= { x: 0, y: 0, z: 0 })); // (23/12) un but se fête
  if (j.yeux) e.regard = j.yeux; // (au sifflet final, celui qu'il vient voir : sim/final.js ; à la mi-temps, celui à qui il parle : sim/pause.js)
  // (23/12) la vie sans ballon (rendu/vie.js) : ses yeux qui quittent la balle une demi-seconde, puis ce que disent ses bras
  const vie = j.gardien ? null : vieDe(M), loin = vie && j.mode === 'loco' ? ailleurs(vie, M, j) : null;
  if (loin) e.regard = loin;
  // (23/12) ce que le score lui fait, pour son visage (rendu/visage.js) : 1 content, −1 abattu
  e.moral = M.phase === 'but' || M.fete ? (M.butEquipe === j.e ? 1 : -1) : M.phase === 'fin' && M.final && M.final.e >= 0 ? (M.final.e === j.e ? 1 : -1)
    : M.phase === 'mitemps' ? 0.5 * Math.sign((M.score[0] - M.score[1]) * (j.e ? -1 : 1)) : 0; // (à la mi-temps, à moitié)
  e.saut = !!cache.saut;
  if (g && GESTES.has(j.mode)) {
    const G = (cache.g ??= {});
    G.nom = g.nom; G.t = g.t; G.type = g.type; G.taux = g.taux; G.surface = g.donnees?.surface ?? null; G.impact = g.impact;
    // (bola-app#32) la commande jouée (id de la ligne de entrees/touches.js : passe, passePuissante, frappe, finesse, piqué…)
    // et l'élan tenu armé d'une charge : le rendu choisit le geste par la commande (lot A2)
    G.commande = g.donnees?.spec?.commande ?? g.donnees?.commande ?? null; G.gel = !!g.gel;
    // (lot A2) le pied qui frappe (0 gauche, 1 droit) et le début de l'élan (s de clip) : la couche « geste de commande »
    // du rendu y cale sa posture et son IK du pied
    G.pied = g.donnees?.pied ?? null; G.debut = g.debut ?? 0; G.fait = !!g.fait;
    G.net = false;
    e.geste = G;
  } else e.geste = null;
  e.corpsG = null; e.releveG = false;
  if (j.gardien) etatGardien(M, j, I, balle, cache, e);
  e.appui = j.appuiT != null && M.t - j.appuiT < 0.35 ? Object.assign((cache.appui ??= {}), { x: j.appuiX, z: j.appuiZ, f: j.appuiF, age: M.t - j.appuiT }) : null;
  // (17/12, « que leurs pieds épousent le ballon ») un contrôle tient le pied sur la balle 0,22 s (une touche de conduite :
  // 0,12 s) ; et la balle qui arrive sur lui (à moins de 0,16 s, au sol) appelle déjà son pied : âge négatif
  const ctl = j.toucheT != null && j.controleT === j.toucheT, durT = ctl ? 0.22 : 0.12;
  e.touche = j.toucheT != null && M.t - j.toucheT < durT ? Object.assign((cache.touche ??= {}), { age: M.t - j.toucheT, b: balle, dur: durT, ctl }) : null;
  if (!e.touche && porteur !== j && M.balle.possesseur == null && M.balle.p.y < 0.4 && !j.gardien) {
    const bl = M.balle, dx = I.x - balle.x, dz = I.z - balle.z, d = Math.hypot(dx, dz), vr = d > 0.01 ? ((bl.v.x - j.v.x) * dx + (bl.v.z - j.v.z) * dz) / d : 0;
    if (d < 2.6 && vr > 2 && (bl.recepteur === j.i || d < 1.2)) { const ta = Math.max(0, d - 0.3) / vr; if (ta < 0.16) e.touche = Object.assign((cache.touche ??= {}), { age: -Math.max(0.001, ta) * (0.09 / 0.16), b: balle, dur: 0.22, ctl: true }); }
  }
  // (21/12, Sabri : « l'impact que chaque pied a sur le ballon ») le contact d'un pied avec la balle, annoncé par la simulation
  // (sim/foulee.js) : le pied, la surface, l'instant (tau : dans combien de temps ; négatif, il y a combien de temps),
  // l'endroit. Le rendu y mène ce pied (rendu/jambes.js) : « avant » s pour y venir, « apres » s pour la quitter
  const ct = j.ct, tau = ct ? ct.t - M.t : -9;
  // (un contact qui vient d'avoir lieu et dont le suivant est déjà annoncé : cette image montre d'abord le premier)
  if (cache.ctVu > 0.004 && cache.ctT <= M.t + 1e-6 && ct && Math.abs(ct.t - cache.ctT) > 0.03 && ct.t > M.t) { e.contact = cache.ct; e.contact.tau = 0; cache.ctVu = 0; }
  else if (ct && tau > -0.14 && tau < 0.3 && !j.gardien) {
    const K = (cache.ct ??= { b: { x: 0, y: 0, z: 0 }, d: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 } });
    // (le temps qu'il a eu pour y venir : de 0,05 à 0,2 s)
    if (cache.ctP !== ct.pied || Math.abs((cache.ctT ?? -9) - ct.t) > 0.06) cache.ctA = Math.max(0.05, Math.min(0.2, tau));
    cache.ctT = ct.t; cache.ctP = ct.pied; cache.ctVu = tau;
    K.pied = ct.pied; K.tau = tau; K.avant = cache.ctA; K.apres = ct.vif ? 0.3 : 0.16; K.surface = ct.surface; K.vif = !!ct.vif; // (vif : une passe du tac au tac, le pied frappe et accompagne)
    K.b.x = ct.x; K.b.y = ct.y + (e.dy ?? 0); K.b.z = ct.z; K.d.x = ct.dx; K.d.z = ct.dz; K.v.x = ct.vx; K.v.z = ct.vz;
    e.contact = K;
  } else { e.contact = null; cache.ctVu = 0; if (tau < -0.14) cache.ctP = null; }
  // le calme : 0 près de la balle, en jeu ; 1 loin de l'action, ou quand le jeu est arrêté (l'attente debout, détendue)
  // (22/12 : balle au pied, arrêté, personne à moins de 2 m : il se redresse et lève la tête ; il restait accroupi, comme un gardien)
  const arret = M.phase === 'jeu' && !M.hors ? M.arret : null, loinB = Math.hypot(I.x - M.balle.p.x, I.z - M.balle.p.z);
  let calme = 1; e.mort = !(M.phase === 'jeu' && !M.hors && !M.arret); // (24/12 : le jeu est arrêté)
  if (e.mort) {
    // (24/12) la balle posée, on attend debout ; le tireur est prêt, ceux que ça regarde se tiennent prêts ; il prend son élan, ils se baissent
    if (arret && arret.pret != null) { const mur = !!M.mur?.places[j.i], c = arret.part != null ? (mur ? 0.15 : 0) : mur ? 0.6 : 0.3; calme = arret.places?.[j.i] || mur ? c : Math.max(c, Math.min(1, (loinB - 7) / 5)); }
  } else {
    calme = Math.max(0, Math.min(1, (loinB - 7) / 5));
    if (M.balle.possesseur === j.i && !j.gardien) {
      let pres = 9;
      for (const o of M.joueurs) if (o.e !== j.e && !o.absent) pres = Math.min(pres, Math.hypot(o.p.x - j.p.x, o.p.z - j.p.z));
      calme = 0.85 * Math.max(0, Math.min(1, (pres - 2) / 2));
    }
  }
  e.calme = calme;
  e.choc = j.chocT != null && M.t - j.chocT < 0.9 ? Object.assign((cache.choc ??= {}), { age: M.t - j.chocT, x: j.chocX, z: j.chocZ, f: j.chocF, t0: j.chocT }) : null;
  // (bola-app#26, lot 2) le tirage de maillot : le dos du porteur que le défenseur tient (repère du jeu)
  const tc = j.tireCible != null ? M.joueurs[j.tireCible] : null;
  e.tire = tc ? Object.assign((cache.tire ??= {}), { x: tc.p.x, y: 1.15, z: tc.p.z }) : null;
  // (22/12) le joueur le plus proche, debout, à moins de 1,2 m : dans un duel, le corps ne se penche pas au travers de
  // l'autre (rendu/animateur.js) ; nx, nz : vers lui, libre : la place entre les deux bustes (m)
  let V = null, dV = 1.2;
  for (const o of M.joueurs) if (o !== j && !o.absent && o.mode !== 'sol' && o.mode !== 'releve') { const d = Math.hypot(o.p.x - I.x, o.p.z - I.z); if (d < dV && d > 0.05) { dV = d; V = o; } }
  if (V) { const W = (cache.voisin ??= {}); W.nx = (V.p.x - I.x) / dV; W.nz = (V.p.z - I.z) / dV; W.libre = dV - demiCorps(I.cap, W.nx, W.nz) - demiCorps(V.cap, W.nx, W.nz); e.voisin = W; } else e.voisin = null;
  // (22/12) un dribble ou un tacle debout dessiné à la main (sim/dribbles.js, tacles.js) : la fiche et son trajet, à l'instant
  // affiché ; rendu/figures.js en lit toute la pose. Un dribble qui se prépare : le corps se ramasse
  if (g && g.donnees?.plan && !g.donnees.rep && !g.donnees.fete && j.mode === 'geste') {
    const K = (cache.fig ??= {});
    K.D = g.donnees; K.t = Math.max(0, g.t - (I.retard ?? 0)); K.v = M.balle.v; K.ct = j.ct; K.dy = dy; K.pos = I; e.fig = K;
  } else e.fig = null;
  // (22/12) le tacle glissé et son relevé, dessinés aussi (rendu/glissade.js), et la reprise d'une balle en l'air (rendu/reprises.js),
  // jusqu'au sol pour un ciseau ; (23/12) la fin de course d'un buteur (rendu/fetes.js)
  if (g && ((g.donnees?.F?.vif && (j.mode === 'sol' || j.mode === 'releve')) || (g.donnees?.rep && (j.mode === 'geste' || j.mode === 'sol')) || (g.donnees?.fete && j.mode === 'geste'))) {
    const K = (cache.gl ??= { tete: { lacet: 0, tangage: 0 } });
    K.D = g.donnees; K.t = Math.max(0, g.t - (I.retard ?? 0)); K.pos = I; K.b = balle; K.v = M.balle.v; K.rayon = rayon; K.dy = dy; K.i = g.donnees.avec ?? null; K.autre = null; e.glisse = K; // (i, autre : celui avec qui il fête, son corps, donné par la page)
  } else e.glisse = null;
  e.prepa = !!j.prepa;
  // (23/12) ce que disent ses bras et sa tête (rendu/gestuelle.js) : quoi, depuis quand, de quel côté, avec qui (autre : son corps, donné par la page)
  // (24/12) dans le mur d'un coup franc : ses mains, son saut (rendu/mur.js)
  e.mur = dansLeMur(M, j, I.retard ?? 0, cache);
  const hu = j.humeur ?? e.mur?.carte ?? (vie ? gesteLibre(vie, j) : null), ha = hu ? M.t - hu.t0 - (I.retard ?? 0) : -1;
  e.humeur = hu && ha >= 0 ? Object.assign((cache.hu ??= { autre: null }), { nom: hu.nom, age: ha, c: hu.c, i: hu.i ?? null, t0: hu.t0, vers: hu.vers ?? null }) : null; // (vers : ce qu'il montre, une direction du jeu)
  if (e.humeur) e.humeur.cotes = hu.nom === 'accoladeDos' ? voisinsDuButeur(M, j, I, hu.i, (cache.voisins ??= { i: [-1, -1], qui: [null, null] })) : null; // (qui : leurs corps, donnés par la page)
  // (23/12) une balle qui lui échappe de peu, une frappe qui arrive sur lui (rendu/reflexes.js) : il tend la jambe, il se protège
  const rx = vie && !e.contact && !e.mur ? reflexeDe(M, j) : null;
  e.reflexe = rx ? Object.assign((cache.rx ??= {}), rx, { id: rx.t0, age: M.t - rx.t0 - (I.retard ?? 0) }) : null;
  const dph = vie ? foulee(M, j) : 0; if (dph) e.phase = (j.phase + dph + 2) % 2; // (en course, le pied qu'il a tendu s'est posé avant son heure)
  // (et le buteur, ses partenaires sur lui : qui est à sa gauche, à sa droite ; -1 : personne)
  e.prend = M.fete && ((M.fete.j === j.i && M.fete.etape >= 2) || M.fete.milieu === j.i) ? partenairesSurLui(M, j, I, (cache.prend ??= { i: [-1, -1], d: [9, 9], qui: [null, null], vient: [0, 0] })) : null; // (25/12 : ou celui du milieu, sur la photo)
  // (24/12) ils sautent tous ensemble : lui et ceux qui le tiennent (sim/fete.js, F.saute ; rendu/saut-ensemble.js)
  e.saute = null;
  if (M.fete?.saute != null) {
    const F = M.fete; let la = F.j === j.i; for (const C of F.copains ?? []) if (C.i === j.i) la = C.la;
    if (la && F.t > F.saute) e.saute = Object.assign((cache.sa ??= {}), { t: F.t - F.saute - (I.retard ?? 0), dec: 0.03 + 0.013 * (((j.i * 7) % 5) - 2), k: 0.86 + 0.07 * ((j.i * 3) % 5) });
  }
  if (e.glisse) e.glisse.saute = e.saute;
  e.arme = j.arme ?? null; // (22/12) arrêté, il charge sa frappe : le pied qui attend derrière (sim/gestes.js, armer)
  e.heurte = M.t - (j.corpsT ?? -9) < 0.03; // (22/12) un autre corps le touche et le freine (sim/contacts.js)
  // (22/12) il court et ne veut plus aller nulle part : il s'arrête pour de bon (rendu/elan.js)
  const it = j.int;
  e.stoppe = j.mode === 'loco' && !j.gardien && !(it && (it.dx || it.dz) && it.allure > 0.02) && !it?.contenir;
  // (25/12) l'allure qu'il veut (m/s ; null : on ne sait pas) : on ne fait pas un pas de côté comme on part au sprint (elan.js)
  e.veut = !it || !j.k || j.mode !== 'loco' ? null : it.dx || it.dz ? vitesseVoulue(j, it, porteur === j) : 0;
  if (!(e.veut >= 0)) e.veut = null;
  // (et ce qu'il regarde, s'il doit se tourner vers lui une fois arrêté : rad, vu de son cap)
  e.ecartR = it?.regard ? Math.atan2(it.regard.x - j.p.x, it.regard.z - j.p.z) - I.cap : 0;
  // (22/12) épaule contre épaule (sim/epaule.js), et celui qu'on vient de bousculer (rendu/duels.js)
  e.epaule = j.ep ?? null;
  e.bousc = j.bousc && M.t - j.bousc.t < 0.9 && M.t >= j.bousc.t ? Object.assign((cache.bousc ??= {}), { x: j.bousc.x, z: j.bousc.z, f: j.bousc.f, age: M.t - j.bousc.t, t0: j.bousc.t }) : null;
  // (31/12) la balle vient de le taper (sim/corps.js, taper) : rendu/encaisse.js le dessine, à la place des vieilles captures d'amorti
  // (la poitrine, la cuisse), jouées pour une touche que rien n'avait préparée : il y regardait le plafond
  const Tp = j.tape, aT = Tp ? M.t - Tp.t - (I.retard ?? 0) : -1;
  e.tape = Tp && !j.gardien && aT >= 0 && aT < 0.9 ? Object.assign((cache.tape ??= {}), { x: Tp.x, z: Tp.z, y: Tp.y, vr: Tp.vr ?? 0, f: Tp.f, age: aT, t0: Tp.t }) : null;
  if (Tp && e.geste?.type === 'controle' && !g.donnees?.ctl && Math.abs(M.t - Tp.t - g.age) < 0.06 && (AMORTIS.has(g.nom) || (Tp.f > 0.25 && g.donnees?.surface === 'cuisse'))) e.geste = null; // (parti avec ce coup-là)
  // (22/12) la balle lui passe entre les jambes (sim/pont.js) : depuis quand, quand elle est sous lui, et de quel côté l'autre s'en va
  const po = j.ponte, ap = po ? M.t - po.t : -1;
  e.ponte = po && ap >= 0 && ap < po.passe - po.t + 0.75 && j.mode === 'loco' ? Object.assign((cache.po ??= {}), { age: ap, tp: po.passe - po.t, l: po.c * (po.uz * Math.cos(I.cap) + po.ux * Math.sin(I.cap)) }) : null;
  // (24/12) l'appel d'un petit pont : son épaule part d'un côté (c, 1 : sa gauche), l'autre y va (sim/pont.js)
  const fa = j.epauleFeinte ? M.t - j.epauleFeinte.t - (I.retard ?? 0) : -1;
  e.appel = fa >= 0 && fa < 0.7 && j.mode === 'loco' ? Object.assign((cache.fa ??= {}), { c: j.epauleFeinte.c, age: fa }) : null;
  // (22/12) il protège sa balle (sim/bouclier.js) : de quel côté est l'autre, et où il est, affiché
  const bq = porteur === j ? j.bq : null, bo = bq ? M.joueurs[bq.o] : null;
  e.bouclier = bo ? Object.assign((cache.bq ??= {}), { i: bq.o, c: bq.c, x: bo.p.x, z: bo.p.z, t: M.t - bq.t }) : null;
  // et celui qui est contre son dos : une main sur lui
  const pd = porteur && porteur !== j && porteur.bq?.o === j.i && !j.gardien ? porteur : null;
  e.contreDos = pd && Math.hypot(pd.p.x - I.x, pd.p.z - I.z) < 1.15 ? Object.assign((cache.cd ??= {}), { i: pd.i, x: pd.p.x, z: pd.p.z, cap: pd.cap, c: pd.bq.c }) : null;
  // (24/12) un centre est en l'air et il a pris son homme (sim/centres.js) : droit, prêt à sauter, la balle des yeux, l'homme de la main
  const mR = j._mq && M.t - j._mq.t < 0.05 && M.balle.recepteur != null ? M.joueurs[M.balle.recepteur] : null, prend = mR && mR.e !== j.e;
  e.haute = prend ? 1 : 0; if (prend) e.vient = true;
  if (prend && !e.contreDos && Math.hypot(mR.p.x - I.x, mR.p.z - I.z) < 1.15) e.contreDos = Object.assign((cache.cd ??= {}), { i: mR.i, x: mR.p.x, z: mR.p.z, cap: mR.cap, c: (mR.p.x - I.x) * Math.cos(I.cap) - (mR.p.z - I.z) * Math.sin(I.cap) > 0 ? -1 : 1 }); // (la main de son côté)
  // (22/12) en garde, face au porteur (rendu/duels.js) : de tout son cœur à moins de 4 m de la balle, plus droit de loin
  // (24/12 : la balle arrêtée, personne ne reste accroupi à la regarder ; la garde revient quand le tireur prend son élan)
  const glisse = enGarde(j, porteur === j), joue = !e.mort || arret?.part != null;
  // (25/12, à côté de FC Mobile : de tout son cœur à deux mètres, pas à quatre ; plus loin il suit, debout)
  e.garde = glisse && joue && !j.gardien && !j.ep && !bo ? 1 - 0.45 * Math.max(0, Math.min(1, (loinB - 1.8) / 2.4)) - 0.3 * Math.max(0, Math.min(1, (loinB - 4.2) / 4)) : 0;
  e.gCote = j.gCote; e.gLat = j.gLat; e.gx = glisse ? j.gX : e.vx; e.gz = glisse ? j.gZ : e.vz; e.ga = j.gA; // (de quel côté, la vitesse qu'il veut, ce qu'il y met : ses pas en dépendent)
  return e;
}

const borne = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
/**
 * (23/12) Le gardien : ce que rendu/gardien-corps.js dessine (e.corpsG). Une parade, telle que la simulation la calcule ; la garde, tant qu'il
 * reste face au jeu ou tient la balle. Le relevé est une capture, jouée comme un geste (e.releveG) ; quand il court, il court comme les autres.
 */
function etatGardien(M, j, I, balle, cache, e) {
  const g = j.g, D = g?.donnees?.parade ?? null, b = M.balle, s = Math.hypot(j.v.x, j.v.z), tient = b.garde === j.i;
  const K = (cache.kg ??= { D: null, t: 0, id: 0, pos: I, regard: null, charge: null, humeur: null });
  if (D) {
    const t = Math.max(0, g.t - (I.retard ?? 0)); corpsParade(D, t, lu);
    if (lu.releve >= 0) { e.geste.t = lu.releve; e.geste.taux = RELEVE.taux; e.geste.net = true; e.releveG = true; return; }
    if (cache.kgD !== D) { cache.kgD = D; K.id++; }
    e.geste = null; K.D = D; K.t = t;
  } else if (!g && j.mode === 'loco' && (j.int?.contenir || tient || M.phase === 'but' || M.phase === 'engagement' || s < 1) && s < 4.4) K.D = null; // (le but, l'engagement : personne ne lui dit rien)
  else return;
  const zb = butDe(j.e), dBut = Math.hypot(b.p.x, b.p.z - zb), q = b.possesseur != null ? M.joueurs[b.possesseur] : null, dk = Math.hypot(b.p.x - j.p.x, b.p.z - j.p.z);
  K.pos = I; K.vx = j.v.x; K.vz = j.v.z; K.aLat = j.aLat; K.aLong = j.aLong; K.b = balle; K.regard = tient && e.regard ? e.regard : balle; K.tient = tient;
  // droit quand le jeu est loin ou arrêté, sur ses appuis dès qu'on peut tirer ; à nous la balle : il souffle
  const joue = M.phase === 'jeu' && !M.hors && !M.arret, nous = q && q.e === j.e;
  K.alerte = (joue ? borne(1 - (dBut - 9.5) / 9) : M.coupe?.j === j.i ? 0.1 : M.arret && M.arret.e !== j.e ? 0.7 * borne(1 - (dBut - 9) / 6) : 0.1) * (nous ? 0.35 : 1);
  K.duel = joue && q && !nous && b.p.y < 0.8 && Math.abs(j.p.z - zb) > 1.75 && dk < 5.5 ? borne((6 - dk) / 2) : 0;
  K.saute = j.saute ? M.t - j.saute.t : null; K.sauteT = j.saute?.t ?? null;
  if (j.charge) { (K.ch ??= { c: 0, t: 0 }).c = j.charge.c; K.ch.t = M.t - j.charge.t; K.charge = K.ch; } else K.charge = null;
  K.humeur = humeurDe(M, j, cache, !D);
  // (24/12) il règle son mur : il regarde ceux qu'il place
  if (K.humeur?.nom === 'mur' && M.mur) { const V = (K.eux ??= { x: 0, y: 1.45, z: 0 }), H = M.mur.hommes; V.x = V.z = 0; for (const i of H) { V.x += M.joueurs[i].p.x / H.length; V.z += M.joueurs[i].p.z / H.length; } K.regard = V; }
  e.corpsG = K;
}
