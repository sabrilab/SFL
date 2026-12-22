// L'état d'animation d'un joueur, lu dans la simulation (bola-app#26) : ce que rendu/animateur.js reçoit à chaque
// image. Une seule fonction pour la page (match.js) et pour le banc d'animation (tools/jeu-banc-anim.ts) : le banc
// mesure exactement ce que la page montre. Sans three ; aucune allocation par image (l'objet e et ses sous-objets
// sont gardés dans cache).
import { allongeBras, mainsMonde, mainsSurBalle } from '../sim/gardien.js';
import { enGarde } from '../sim/garde.js';

const GESTES = new Set(['geste', 'sol', 'releve', 'pivot']), mainsT = { x: 0, y: 0, z: 0 };

/**
 * M : le monde ; j : le joueur ; I : sa position interpolée { x, z, cap } ; porteur : le porteur (ou null) ;
 * balle : la balle affichée { x, y, z } (son centre), rayon : son rayon affiché, dy : la hauteur en plus de son centre par
 * rapport à la simulation (match.js) ; cache : un objet propre au joueur.
 */
/** La demi-épaisseur d'un buste dans une direction : 25 cm d'une épaule à l'axe, 15 cm de la poitrine à l'axe. */
const demiCorps = (cap, nx, nz) => Math.hypot(0.25 * (nx * Math.cos(cap) - nz * Math.sin(cap)), 0.15 * (nx * Math.sin(cap) + nz * Math.cos(cap)));

export function etatAnim(M, j, I, porteur, balle, cache, rayon = 0.11, dy = 0) {
  const e = (cache.e ??= { geste: null, appui: null, touche: null, choc: null, contact: null });
  e.rayon = rayon; e.dy = dy;
  const g = j.g;
  e.vx = j.v.x; e.vz = j.v.z; e.cap = I.cap; e.phase = j.phase; e.balle = porteur === j; e.mode = j.mode;
  e.aLong = j.aLong; e.aLat = j.aLat; e.d = j.d; e.regard = M.balle.p; e.pos = I; e.boule = balle;
  e.allonge = j.gardien ? allongeBras(j) : 0;
  // (22/12) le gardien qui tient la balle : quelles mains la tiennent ; il regarde celui à qui il va la donner
  e.mains = j.gardien ? mainsSurBalle(j, M.balle) : null;
  if (e.mains && j.int?.regard) e.regard = j.int.regard;
  // pendant un arrêt, ses mains vont à la balle qui arrive (elle est à moins de 1,3 m et s'approche)
  e.approche = 0;
  if (j.gardien && !e.mains && g && (g.type === 'arret' || g.type === 'plongeon')) {
    const bl = M.balle, h = mainsMonde(j, mainsT), dx = h.x - bl.p.x, dy = h.y - bl.p.y, dz = h.z - bl.p.z, d = Math.hypot(dx, dy, dz);
    if (d < 1.3 && bl.v.x * dx + bl.v.y * dy + bl.v.z * dz > 0) e.approche = Math.min(1, (1.3 - d) / 0.9);
  }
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
    e.geste = G;
  } else e.geste = null;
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
  let calme = 1;
  if (M.phase === 'jeu' && !M.hors && !M.arret) {
    calme = Math.max(0, Math.min(1, (Math.hypot(I.x - M.balle.p.x, I.z - M.balle.p.z) - 7) / 5));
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
  if (g && g.donnees?.plan && !g.donnees.rep && j.mode === 'geste') {
    const K = (cache.fig ??= {});
    K.D = g.donnees; K.t = Math.max(0, g.t - (I.retard ?? 0)); K.v = M.balle.v; K.ct = j.ct; K.dy = dy; K.pos = I; e.fig = K;
  } else e.fig = null;
  // (22/12) le tacle glissé et son relevé, dessinés aussi (rendu/glissade.js), et la reprise d'une balle en l'air (rendu/reprises.js),
  // jusqu'au sol pour un ciseau
  if (g && ((g.donnees?.F?.vif && (j.mode === 'sol' || j.mode === 'releve')) || (g.donnees?.rep && (j.mode === 'geste' || j.mode === 'sol')))) {
    const K = (cache.gl ??= { tete: { lacet: 0, tangage: 0 } });
    K.D = g.donnees; K.t = Math.max(0, g.t - (I.retard ?? 0)); K.pos = I; K.b = balle; K.v = M.balle.v; K.rayon = rayon; K.dy = dy; e.glisse = K;
  } else e.glisse = null;
  e.prepa = !!j.prepa;
  e.arme = j.arme ?? null; // (22/12) arrêté, il charge sa frappe : le pied qui attend derrière (sim/gestes.js, armer)
  e.heurte = M.t - (j.corpsT ?? -9) < 0.03; // (22/12) un autre corps le touche et le freine (sim/contacts.js)
  // (22/12) il court et ne veut plus aller nulle part : il s'arrête pour de bon (rendu/elan.js)
  const it = j.int;
  e.stoppe = j.mode === 'loco' && !j.gardien && !(it && (it.dx || it.dz) && it.allure > 0.02) && !(j.crochetT > 0) && !it?.contenir;
  // (et ce qu'il regarde, s'il doit se tourner vers lui une fois arrêté : rad, vu de son cap)
  e.ecartR = it?.regard ? Math.atan2(it.regard.x - j.p.x, it.regard.z - j.p.z) - I.cap : 0;
  // (22/12) épaule contre épaule (sim/epaule.js), et celui qu'on vient de bousculer (rendu/duels.js)
  e.epaule = j.ep ?? null;
  e.bousc = j.bousc && M.t - j.bousc.t < 0.9 && M.t >= j.bousc.t ? Object.assign((cache.bousc ??= {}), { x: j.bousc.x, z: j.bousc.z, f: j.bousc.f, age: M.t - j.bousc.t, t0: j.bousc.t }) : null;
  // (22/12) la balle lui passe entre les jambes (sim/pont.js) : depuis quand, quand elle est sous lui, et de quel côté l'autre s'en va
  const po = j.ponte, ap = po ? M.t - po.t : -1;
  e.ponte = po && ap >= 0 && ap < po.passe - po.t + 0.75 && j.mode === 'loco' ? Object.assign((cache.po ??= {}), { age: ap, tp: po.passe - po.t, l: po.c * (po.uz * Math.cos(I.cap) + po.ux * Math.sin(I.cap)) }) : null;
  // (22/12) il protège sa balle (sim/bouclier.js) : de quel côté est l'autre, et où il est, affiché
  const bq = porteur === j ? j.bq : null, bo = bq ? M.joueurs[bq.o] : null;
  e.bouclier = bo ? Object.assign((cache.bq ??= {}), { c: bq.c, x: bo.p.x, z: bo.p.z, t: M.t - bq.t }) : null;
  // et celui qui est contre son dos : une main sur lui
  const pd = porteur && porteur !== j && porteur.bq?.o === j.i && !j.gardien ? porteur : null;
  e.contreDos = pd && Math.hypot(pd.p.x - I.x, pd.p.z - I.z) < 1.15 ? Object.assign((cache.cd ??= {}), { x: pd.p.x, z: pd.p.z, cap: pd.cap, c: pd.bq.c }) : null;
  // (22/12) en garde, face au porteur (rendu/duels.js) : de tout son cœur à moins de 4 m de la balle, plus droit de loin
  const glisse = enGarde(j, porteur === j);
  e.garde = glisse && !j.ep && !bo ? 1 - 0.65 * Math.max(0, Math.min(1, (Math.hypot(I.x - M.balle.p.x, I.z - M.balle.p.z) - 4) / 5)) : 0;
  e.gCote = j.gCote; e.gLat = j.gLat; e.gx = glisse ? j.gX : e.vx; e.gz = glisse ? j.gZ : e.vz; e.ga = j.gA; // (de quel côté, la vitesse qu'il veut, ce qu'il y met : ses pas en dépendent)
  return e;
}
