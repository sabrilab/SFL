// Les gardiens (bola-app#23) : placement, lecture du tir, plongeon calé sur les mains, capter ou repousser, relance.
//
//   · Placement : sur la bissectrice entre la balle et les deux poteaux, à 0,7-1,6 m de sa ligne selon la distance de
//     la balle, face au jeu, en pas chassés (contenir, 2-3 m/s).
//   · Lecture : après un temps de réaction à graine (0,23-0,32 s, un peu plus de près ; il laisse toujours 0,14 s de vol à la
//     balle, et 0,12 s au moins de réaction ; une balle enroulée se lit 0,07 s plus tard), la trajectoire est PRÉDITE toutes
//     les 30 ms avec le même intégrateur que le ballon (traînée, effet, rebonds), sans hasard, jusqu'à la ligne : on obtient
//     le point de passage et l'instant. À côté ou au-dessus : il regarde passer. La balle est encore loin : il attend le
//     dernier moment pour partir (tropTot). Trop tard : il plonge quand même, et ses mains n'ont que le temps qu'il a (23/12 :
//     un tir placé près du poteau passe au bout de ses gants, un tir sur lui, jamais ; avant, c'était l'inverse).
//   · Choix : près du corps et sous 1,9 m, arrêt debout (k_block en bas, k_catch à hauteur) ; sinon plongeon. La table
//     des mains du clip (sim/clips.js) donne, image par image, où sont les mains : on choisit l'image, le côté
//     (k_dive_r ou k_dive_l, joué depuis 0,45 s : l'élan de la capture est sauté), le cap et le rythme (0,8-1,3)
//     pour que les mains arrivent au point de passage à
//     l'instant prédit. L'écart qui reste (0,5 m au plus) est pris par un appel au départ, à 3,2 m/s au plus. La racine ne bouge plus
//     pendant le plongeon (le clip porte déjà le déplacement des hanches) : c'est ce qui le faisait glisser deux fois.
//     À la fin du clip, il est debout à côté de sa racine : la racine le rejoint (le rendu enchaîne sans fondu).
//   · Contact : la balle est testée contre les mains (sphère de 0,14 m) et le corps (capsule jusqu'aux mains), sur
//     son segment du pas (rien ne passe à travers à 30 m/s). Captée sous 16 m/s de vitesse relative, au centre des
//     mains, sous 1,6 m ; repoussée sinon (restitution 0,35-0,5, vers l'extérieur du but) ; du bout des doigts au
//     bord : déviée de 5 à 20°. Plus de tirage au sort de l'arrêt : c'est la géométrie qui décide.
//     (23/12) Du corps aussi : la balle rebondit du point touché (surCorps) ; elle glissait sur un gardien couché et entrait.
//   · (bola-app#26) Dans l'axe : parade couchée (k_block), arrêt face (k_catch_std), saut (k_high) ; balle basse loin
//     de lui : le plongeon bas sur le côté (k_low_l / k_low_r) concourt avec le plongeon haut ; trop tard : battu
//     (k_miss).
//   · (bola-app#26, lot 2) Placement sur l'angle (surAngle) : sur la bissectrice balle-poteaux ; sortie face à un
//     porteur seul à moins de 9 m (jusqu'à 3,2 m de la ligne).
//   · Après : la balle contre la poitrine, deux pas en avant, tourné vers un partenaire (tenir) ; puis à la main (k_throw,
//     avec son root motion) ou au pied (k_kick, au-delà de 14 m) : la balle suit la main qui la porte (TRAJETS) et part
//     quand elle la lâche ; sortie sur une balle libre de sa surface s'il y arrive le premier.
//   · (23/12) En main (main-gardien.js) : src, l'intention de celui qui le tient. Le stick le place ; « plonger » le fait partir
//     de son côté dès que la balle est frappée, un pas d'appel avant (prendreAppel, devancer) ; la balle dans les mains, il
//     choisit à qui il la donne (tenirMain).
import { PAS, CORPS as C, BALLON, BUT_DL, BUT_H, TERRAIN, butDe, LB } from './constantes.js';
import { lancerGeste, mainsA, piedA, versMonde, clamp, enrouler, duree, finirGeste } from './corps.js';
import { CLIPS, FPS_CLIPS } from './clips.js';
import { balleApres, hauteurApres, predire } from './ballon.js';
import { choisirPartenaire, partenaireVise } from './gestes.js';
import { GARDIEN, deplacer, lanceDe, pousse } from './main-gardien.js';
import { atan2, cos, hypot, sin } from './maths.js';

const R = BALLON.R;
// un plongeon se joue au plus 1,3 fois plus vite que la capture Mixamo : au-delà, le gardien serait surhumain
const TAUX_MAX = 1.3;
// la prise d'élan de la capture est sautée : les mains ne partent de côté qu'à 0,5 s de clip (table des mains), le
// plongeon commence donc à 0,45 s, le gardien déjà sur son appel (avant : 0,2 s, et le corps ne bougeait qu'une fois
// la balle au fond)
// (bola-app#26) la parade couchée sur le côté (goalkeeper_body_block, hanches gardées) : ses mains partent à 0,4 s
const ELANS = { k_dive_r: 0.45, k_dive_l: 0.45, k_low_r: 0.35, k_low_l: 0.35 };
// (23/12) l'erreur de lecture d'une frappe (seTromper), en mètres, sur une balle à 20 m/s et à 10 m de lui : presque rien de près, où il
// se jette sans lire, et de moins en moins au-delà de 10,5 m, où il a le temps de corriger ; jamais plus de la moitié de l'écart
const LECTURE = { erreur: 0.34, pres: 7, plein: 10, corrige: 10.5, loin: 16, part: 0.5 };
const t1 = { x: 0, y: 0, z: 0 }, t2 = { x: 0, y: 0, z: 0 }, t3 = { x: 0, y: 0, z: 0 }, t4 = { x: 0, y: 0, z: 0 };

/** Les mains du gardien dans le monde (x, y, z), d'après le clip qu'il joue. */
export function mainsMonde(k, out) {
  const g = k.g;
  if (g && CLIPS[g.nom]?.mains) mainsA(g.nom, g.t, t1);
  else mainsA('k_idle', 0, t1);
  versMonde(k.cap, t1.x, t1.z, t2);
  out.x = k.p.x + t2.x; out.y = t1.y; out.z = k.p.z + t2.z;
  // l'allonge des bras (IK, ± 0,4 m en hauteur) vers la balle, qui monte jusqu'à l'image visée et y reste
  out.y += allongeBras(k);
  // sur sa ligne, les gants s'arrêtent au poteau (le plongeon plus tôt les y menait : ils ne le traversent pas)
  const zb = butDe(k.e);
  if (Math.abs(out.z - zb) < 0.35 && out.y < BUT_H + 0.1) { const lim = BUT_DL - BALLON.poteauR - 0.08; if (out.x > lim) out.x = lim; else if (out.x < -lim) out.x = -lim; }
  return out;
}
/** L'allonge des bras du gardien pendant un arrêt (m), pour le rendu (IK des bras). dy0 : où elle en était à t0, quand il l'a corrigée (devancer). */
export function allongeBras(k) {
  const g = k.g, D = g?.donnees;
  if (!D || (!D.dy && !D.dy0)) return 0;
  const a = D.dy0 ?? 0, t0 = D.dy0 != null ? D.t0 : 0;
  return a + (D.dy - a) * clamp((g.t - t0) / Math.max(0.05, D.tVise - t0), 0, 1);
}

const dedansDe = (e) => -Math.sign(butDe(e)); // vers le terrain

/** L'intention du gardien, et ses décisions (appelé avant la locomotion). src : l'intention de celui qui le tient en main, ou null. */
export function pasGardien(m, k, src = null) {
  const b = m.balle, zb = butDe(k.e);
  const it = k.int;
  it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; it.contenir = true; it.regard = b.p; it.protege = false; it.charge = false; it.vaBalle = false; it.cherche = false; it.action = null;
  k.lecture ??= null;

  // il tient la balle : il se relève, la serre contre lui, avance d'un ou deux pas en cherchant un partenaire, puis relance
  if (b.garde === k.i) {
    finPlongeon(m, k);
    tenir(m, k, src);
    return;
  }
  k.enMain = null; k.vers = null; if (k.tenue) k.tenue.cle = null;
  k.attente = m.rng.gardiens.entre(0.7, 1.5);

  // un plongeon ou un arrêt en cours : rien d'autre
  if (k.g && (k.g.type === 'plongeon' || k.g.type === 'arret' || k.g.type === 'battu')) {
    if (k.g.donnees?.devine) devancer(m, k);
    finPlongeon(m, k);
    return;
  }
  if (k.g && k.g.type !== 'relance') return;
  // (23/12) en main : plonger, tout de suite si la balle est frappée, sinon il prend son appel et part avec elle
  const main = pousse(src);
  if (src?.action?.type === 'plonger' && !k.g) {
    const x = src.action.dx ?? 0, cote = Math.abs(x) > 0.3 ? Math.sign(x) : 0;
    if (!k.appel) k.appel = { cote, t: 0 };
    else if (cote) k.appel.cote = cote; // (le côté arrive après l'appui : le doigt qui glisse depuis le bouton)
  }
  if (k.appel && (k.g || !src)) k.appel = null;
  if (k.appel && prendreAppel(m, k)) return;

  // un tir vers son but : lecture puis action
  const t = b.tir;
  if (t && t.e !== k.e && b.garde == null) {
    if (!k.lecture || k.lecture.t0 !== t.t0) {
      const tireur = m.joueurs[t.j];
      const pres = hypot(tireur.p.x - k.p.x, tireur.p.z - k.p.z) < 6 ? 0.06 : 0;
      // (correctifs #32, D1 du contrôle du jeu) le temps de réaction laisse au moins 0,14 s de vol à la balle (0,12 s de
      // réaction au moins) : sur une frappe de près, le gardien lit le geste du tireur et plonge, même court ; avant, une
      // frappe à 7 m (0,32 s de vol) arrivait avant la fin de sa réaction : 0 plongeon sur 45, 45 buts. De plus loin, rien
      // ne change (0,26 à 0,36 s)
      // (23/12) une balle enroulée part à côté avant de rentrer : il la lit un peu plus tard (0,07 s pour 60 cm de courbe)
      const fin = predire(b, (q) => (q.p.z - zb) * Math.sign(zb) >= 0, 2.2);
      const courbe = fin ? 0.07 * clamp(Math.abs(b.p.x + (b.v.x / Math.max(1, Math.abs(b.v.z))) * Math.abs(zb - b.p.z) - fin.p.x) / 0.6, 0, 1) : 0;
      const vol = (fin?.t ?? 9) + (m.t - t.t0), base = (m.rng.gardiens.entre(0.23, 0.32) + pres) / (m.force[k.e] * k.k.reflexe); // (17/12 soir, « améliore le gardien » : 0,26 à 0,36 avant)
      k.lecture = { t0: t.t0, reaction: Math.min(base, Math.max(0.12, vol - 0.14)) + courbe, erreur: seTromper(m, k), prochaine: 0, fait: false, pred: null };
    }
    const L = k.lecture;
    const age = m.t - t.t0;
    if (!L.fait && age >= L.reaction && m.t >= L.prochaine) {
      L.prochaine = m.t + 0.03;
      const s = Math.sign(zb);
      // deux points de la trajectoire prédite : où elle passe la ligne (cadrée ou non), et où elle passe le plan du
      // gardien (c'est là que ses mains doivent être)
      const r = predire(b, (q) => (q.p.z - zb) * s >= 0 || (q.v.z * s <= 0 && Math.abs(q.p.z - zb) > 1), 2.2);
      if (r && (r.p.z - zb) * s >= 0) {
        L.pred = r;
        const cadre = Math.abs(r.p.x) < BUT_DL + 0.15 && r.p.y < BUT_H + 0.15;
        const zk = k.p.z;
        const rk = (b.p.z - zk) * s < 0 ? predire(b, (q) => (q.p.z - zk) * s >= 0, 2.2) : null;
        if (cadre) { if (tropTot(k, rk ?? r)) L.prochaine = 0; else { decider(m, k, unPeuCourt(k, rk ?? r, L.erreur)); L.fait = true; } }
      } else L.pred = null;
    }
    if (main) deplacer(k, src, GARDIEN.v);
    else if (!L.fait && L.pred) { it.dx = clamp(L.pred.p.x - k.p.x, -1, 1); it.allure = 0.6; }
    return;
  }

  // une balle libre qui vient sur lui : il la cueille
  if (b.garde == null && b.possesseur == null && cueillir(m, k, zb)) return;
  if (!main && m.coin && m.coin.e !== k.e && b.garde == null && b.possesseur == null && sortirCentre(m, k, zb)) return;

  // la balle libre dans sa surface, s'il y arrive le premier : il sort
  const dBut = hypot(b.p.x, b.p.z - zb);
  const libreB = b.possesseur == null || (m.joueurs[b.possesseur] && hypot(m.joueurs[b.possesseur].p.x - b.p.x, m.joueurs[b.possesseur].p.z - b.p.z) > 1.6);
  // (bola-app#26, lot 2) sur l'angle : sur la bissectrice de l'angle balle-poteaux, à une profondeur qui grandit
  // quand la balle approche ; face à un porteur seul (aucun coéquipier entre lui et le but) à moins de 9 m, il sort
  // fermer l'angle (jusqu'à 3,2 m de sa ligne, jamais à moins de 1,5 m du porteur)
  let prof = clamp(0.7 + (1 - clamp(hypot(b.p.x, b.p.z - zb) / 15, 0, 1)) * 0.9, 0.7, 1.6);
  const pa = b.possesseur != null ? m.joueurs[b.possesseur] : null;
  if (pa && pa.e !== k.e && dBut < 9 && b.p.y < 0.6) {
    let seul = true;
    for (const o of m.joueurs) {
      if (o.absent || o.e !== k.e || o.gardien || o.mode === 'sol') continue;
      // un coéquipier entre le porteur et le but (plus près du but, dans le couloir)
      if (hypot(o.p.x, o.p.z - zb) < dBut - 0.5 && Math.abs(o.p.x - b.p.x * (hypot(o.p.x, o.p.z - zb) / dBut)) < 1.6) seul = false;
    }
    if (seul) prof = clamp(Math.max(prof, 1.6 + (9 - dBut) * 0.35), 0.7, Math.min(3.2, dBut - 1.5));
    // (bola-app#32, lot A2) la sortie dans les pieds : seul face à lui, le porteur à moins de 1,7 m, la balle au sol et
    // pas encore au pied (plus de 0,35 m devant lui) : le gardien plonge sur la balle (parade couchée dans l'axe, plongeon
    // bas de côté : decider, sur la balle dans 0,22 s) ; une fois toutes les 2,5 s au plus
    const dk = hypot(b.p.x - k.p.x, b.p.z - k.p.z), dpb = hypot(b.p.x - pa.p.x, b.p.z - pa.p.z);
    if (seul && !k.g && dk < 1.7 && dpb > 0.35 && m.t > (k.sortieT ?? -9) + 2.5) {
      k.sortieT = m.t;
      decider(m, k, { p: { x: b.p.x + b.v.x * 0.22, y: 0.12, z: b.p.z + b.v.z * 0.22 }, t: 0.22 });
      m.ev('sortiePieds', { j: k.i });
      if (k.g) return;
    }
  }
  const { x: cxA, z: czA } = surAngle(b.p.x, b.p.z, zb, prof);
  let cx = cxA, cz = czA;
  let vise = false;
  if (libreB && dBut < TERRAIN.surface - 0.3 && hypot(b.v.x, b.v.z) < 9 && b.p.y < 1.5) {
    const tk = hypot(k.p.x - b.p.x, k.p.z - b.p.z) / 5.4;
    const premier = m.joueurs.every((o) => o === k || o.gardien || o.absent || hypot(o.p.x - b.p.x, o.p.z - b.p.z) / 6.2 > tk - 0.1);
    if (premier) { cx = b.p.x; cz = b.p.z; vise = true; }
  }
  // la sortie demandée par l'humain (Y / △ maintenu) : au porteur ou à la balle, dans les 10 m de son but
  if (m.sortie?.[k.e] && dBut < 10 && b.p.y < 1.5) { cx = b.p.x + b.v.x * 0.2; cz = b.p.z + b.v.z * 0.2; vise = true; }
  const dx = cx - k.p.x, dz = cz - k.p.z, d = hypot(dx, dz);
  // (23/12) en main : le stick le place (la sortie tenue l'emporte)
  if (main && !m.sortie?.[k.e]) { deplacer(k, src, src.sprint > 0.3 ? GARDIEN.course : GARDIEN.v); it.contenir = src.sprint <= 0.3; } else if (d > 0.15) {
    it.dx = dx / d; it.dz = dz / d;
    it.allure = clamp(d / 1.5, 0.2, 1); it.sprint = vise ? 0.3 : 0;
    it.contenir = !vise;
  }
  // il ramasse une balle lente à ses pieds (dans sa surface)
  if (b.garde == null && dBut < TERRAIN.surface && b.p.y < 1.7) {
    mainsMonde(k, t1);
    const pres = hypot(b.p.x - k.p.x, b.p.z - k.p.z) < 0.85;
    const vr = hypot(b.v.x - k.v.x, b.v.z - k.v.z);
    const passeDuPartenaire = false;
    if (pres && vr < 7 && !passeDuPartenaire && !(b.dernier === k.i && m.t - b.dernierT < 0.6)) capter(m, k, 'k_scoop');
  }
}

/**
 * Le point sur la bissectrice de l'angle balle-poteaux, à la profondeur prof de la ligne de but zb (vers le terrain).
 * La balle derrière la ligne ou presque sur elle : le poteau le plus proche, devant la ligne.
 */
export function surAngle(bx, bz, zb, prof) {
  const dedans = -Math.sign(zb), zk = zb + dedans * prof;
  const u1x = -BUT_DL - bx, u1z = zb - bz, u2x = BUT_DL - bx, u2z = zb - bz;
  const l1 = hypot(u1x, u1z) || 1, l2 = hypot(u2x, u2z) || 1;
  const vx = u1x / l1 + u2x / l2, vz = u1z / l1 + u2z / l2;
  // (la bissectrice doit aller vers le but : sinon, la balle est sur la ligne ou derrière)
  if ((bz - zk) * dedans < 0.3 || vz * -dedans < 0.15) return { x: clamp(bx, -BUT_DL + 0.25, BUT_DL - 0.25), z: zk };
  const t = (zk - bz) / vz;
  return { x: clamp(bx + vx * t, -BUT_DL + 0.2, BUT_DL - 0.2), z: zk };
}

/**
 * (22/12, Bola : « quand ils arrêtent la balle, ils tournent en rond ») La balle dans les mains. Avant, il se tournait vers
 * la balle qu'il tenait : elle tournait avec lui, il lui courait après (deux tours sur lui-même par arrêt, mesuré). Il
 * cherche maintenant un partenaire des yeux et se tourne vers lui, à 3,5 rad/s au plus, la balle contre la poitrine
 * (tenirBalle) ; personne près de lui : deux pas en avant. Il ne lance que tourné vers celui à qui il la donne.
 */
function tenir(m, k, src) {
  const it = k.int, dedans = dedansDe(k.e), face = dedans > 0 ? 0 : Math.PI;
  it.contenir = false; it.lacet = 3.5; it.dx = 0; it.dz = 0; it.allure = 0;
  if (k.g?.type === 'relance') { pasRelance(m, k); return; }
  if (k.g) { if (src?.action) garderLance(m, k, src, face); it.regard = null; return; }
  if (src && tenirMain(m, k, src, face)) return;
  k.attente = (k.attente ?? 1.5) - PAS;
  if (k.vers == null || m.t >= k.versT) {
    const c = choisirPartenaire(m, k, 0, dedans, Math.PI, PRES);
    k.versT = m.t + 0.4; k.versJ = c ? c.i : null;
    k.vers = c ? atan2(c.p.x - k.p.x, c.p.z - k.p.z) : face;
  }
  let pres = 9;
  for (const o of m.joueurs) if (!o.absent && o.e !== k.e) pres = Math.min(pres, hypot(o.p.x - k.p.x, o.p.z - k.p.z));
  if (k.attente > 0.35 && pres > 3 && Math.abs(k.p.z - butDe(k.e)) < 2.6) { it.dz = dedans; it.allure = 0.26; }
  it.regard = { x: k.p.x + sin(k.vers) * 6, z: k.p.z + cos(k.vers) * 6, y: 1.2 };
  if (k.attente <= 0 && (Math.abs(enrouler(k.vers - k.cap)) < 0.3 || k.attente < -1.2)) relancer(m, k);
}

/** (23/12) En main, la balle dans les mains : la touche de la passe ou du dégagement, gardée jusqu'à ce qu'il soit debout. */
function garderLance(m, k, src, face) {
  const comment = lanceDe(src.action.type), E = (k.enMain ??= { t: 0, seul: 0, vers: null, lance: null });
  if (comment) E.lance = { comment, vers: pousse(src) ? atan2(src.dx, src.dz) : E.vers ?? face, t: m.t, libre: !pousse(src) && E.vers == null };
}
/**
 * (23/12) En main, la balle dans les mains : le stick le fait marcher et le tourne ; une touche la lance au partenaire de ce côté. Faux :
 * il ne fait rien depuis un moment, ou il la garde depuis trop longtemps ; il relance tout seul.
 */
function tenirMain(m, k, src, face) {
  const it = k.int, G = GARDIEN, stick = pousse(src);
  if (src.action) garderLance(m, k, src, face);
  const E = (k.enMain ??= { t: 0, seul: 0, vers: null, lance: null });
  E.t += PAS; E.seul = stick ? 0 : E.seul + PAS;
  if (stick) E.vers = atan2(src.dx, src.dz);
  it.lacet = 7;
  const L = E.lance;
  if (L) {
    // celui du côté du stick (à 40° près, puis à 80°) ; sans stick, le meilleur devant lui ; au pied, pas quelqu'un de tout près
    const sx = sin(L.vers), sz = cos(L.vers), loin = L.comment === 'pied' ? 8 : 0;
    const c = (L.libre ? null : partenaireVise(m, k, sx, sz, 0.7) ?? choisirPartenaire(m, k, sx, sz, 1.4, loin)) ?? choisirPartenaire(m, k, L.libre ? 0 : sx, L.libre ? dedansDe(k.e) : sz, Math.PI, loin || 1.5);
    if (!c) { E.lance = null; return true; }
    const cap = atan2(c.p.x - k.p.x, c.p.z - k.p.z);
    it.regard = { x: c.p.x, z: c.p.z, y: 1.2 };
    if (Math.abs(enrouler(cap - k.cap)) < 0.75 || m.t - L.t > 0.6) { E.lance = null; lancer(m, k, c, L.comment === 'pied'); }
    return true;
  }
  if (E.t > G.tient || E.seul > G.seul) { k.attente = Math.min(k.attente ?? 0, 0); return false; }
  const cap = E.vers ?? face;
  it.regard = { x: k.p.x + sin(cap) * 6, z: k.p.z + cos(cap) * 6, y: 1.2 };
  if (stick) deplacer(k, src, G.marche);
  return true;
}

/** (23/12) Ce qu'il se trompe en lisant cette frappe (m), tiré une fois par tir : une balle qui va vite le trompe plus, un gardien vif moins. */
function seTromper(m, k) {
  const b = m.balle, L = LECTURE, v = hypot(b.v.x, b.v.z) / 20, d = hypot(b.p.x - k.p.x, b.p.z - k.p.z);
  const loin = clamp((d - L.pres) / (L.plein - L.pres), 0.1, 1) * clamp((L.loin - d) / (L.loin - L.corrige), 0.2, 1);
  return Math.abs(m.rng.gardiens.normal()) * L.erreur * v * v * loin / (m.force[k.e] * k.k.reflexe);
}
/**
 * (23/12) La frappe telle qu'il la voit : il la juge plus près de lui qu'elle n'est, et plonge un peu court. Sur lui, il ne se trompe pas.
 * Sans ça, de onze mètres, il sortait neuf tirs sur dix, dans les coins comme au milieu.
 */
function unPeuCourt(k, r, erreur) {
  const dx = r.p.x - k.p.x;
  return { t: r.t, p: { x: r.p.x - Math.sign(dx) * Math.min(LECTURE.part * Math.abs(dx), erreur), y: r.p.y, z: r.p.z } };
}

/** Où la balle frappée passe à sa hauteur : la trajectoire prédite, si elle est cadrée ou presque. */
function passage(m, k) {
  const b = m.balle, zb = butDe(k.e), s = Math.sign(zb), zk = k.p.z;
  const r = predire(b, (q) => (q.p.z - zb) * s >= 0 || (q.v.z * s <= 0 && Math.abs(q.p.z - zb) > 1), 2.2);
  if (!r || (r.p.z - zb) * s < 0 || Math.abs(r.p.x) > BUT_DL + 0.25 || r.p.y > BUT_H + 0.2) return null;
  return ((b.p.z - zk) * s < 0 ? predire(b, (q) => (q.p.z - zk) * s >= 0, 2.2) : null) ?? r;
}
/**
 * (23/12) En main, « plonger », du côté du stick (k.appel.cote, repère du jeu ; 0 : au milieu, il se couche devant lui).
 *   · La balle est déjà frappée : il part sans temps de réaction (d'une balle encore loin, il s'approche d'abord : tropTot).
 *   · Pas encore : il prend son appel, un pas poussé de ce côté, et part à l'instant où elle l'est, avec ce pas d'avance.
 *   · Toujours rien au bout de GARDIEN.plonge.attend : il plonge quand même, et le tireur n'a plus qu'à le contourner.
 * Du bon côté, ses mains vont à la balle ; de l'autre, il est parti pour rien.
 */
function prendreAppel(m, k) {
  const A = k.appel, P = GARDIEN.plonge, t = m.balle.tir, frappee = !!t && t.e !== k.e && m.balle.garde == null, it = k.int;
  const r = frappee ? passage(m, k) : null, lat = r ? r.p.x - k.p.x : 0, bon = !!r && (A.cote ? lat * A.cote > -0.25 : Math.abs(lat) < 0.8);
  if (frappee ? bon && tropTot(k, r) : A.t < P.attend) {
    A.t += PAS;
    it.dx = A.cote; it.allure = A.cote ? P.pousse / C.vTrot : 0; it.contenir = true;
    return true;
  }
  k.appel = null;
  decider(m, k, bon ? r : { p: { x: k.p.x + A.cote * P.x, y: P.y, z: k.p.z }, t: P.t });
  if (!k.g) return false;
  if (bon) { if (k.lecture) k.lecture.fait = true; } else k.g.donnees.devine = A.cote || 2;
  m.ev('plongeMain', { j: k.i, cote: A.cote, tir: frappee });
  return true;
}
/** Il est parti avant le tir : du bon côté, ses mains vont à la hauteur de la balle et son plongeon se cale sur elle ; sinon il est battu. */
function devancer(m, k) {
  const g = k.g, D = g.donnees, t = m.balle.tir, c = CLIPS[g.nom];
  if (!t || t.e === k.e || t.t0 === D.vu || m.t - t.t0 < 0.04 || !c?.mains) return;
  D.vu = t.t0;
  const r = passage(m, k);
  if (!r || r.t < 0.03 || (r.p.x - k.p.x) * (D.devine === 2 ? 0 : D.devine) < -0.1) return; // (de l'autre côté : il est parti, il ne revient pas)
  let best = null;
  for (let i = Math.ceil(g.t * FPS_CLIPS); i < Math.min(c.n, 46); i++) {
    versMonde(k.cap, c.mains[i * 3] / 100, c.mains[i * 3 + 2] / 100, t2);
    const dx = r.p.x - k.p.x - t2.x, y = c.mains[i * 3 + 1] / 100, dy = clamp(r.p.y - y, -0.4, 0.5), taux = (i / FPS_CLIPS - g.t) / r.t;
    const err = Math.max(0, Math.abs(dx) - 0.35) + Math.abs(y + dy - r.p.y) * 0.8 + (taux > 1.7 ? (taux - 1.7) * 2 : taux < 0.35 ? (0.35 - taux) : 0);
    if (!best || err < best.err) best = { err, i, dx, dy, taux };
  }
  if (!best || best.err > 0.8) return;
  D.dy0 = allongeBras(k); D.t0 = g.t; D.dy = best.dy; D.tVise = best.i / FPS_CLIPS;
  g.taux = clamp(best.taux, 0.35, 1.7);
  // le reste de l'écart, en glissant d'autant (son appel, prolongé jusqu'à la balle)
  const pas = clamp(best.dx, -0.35, 0.35);
  D.appel = { x: pas, z: 0, t: clamp(r.t, 0.12, 0.4), de: g.age };
  g.vx0 = 0; g.vz0 = 0;
}

/** La fin d'un plongeon : debout à côté de sa racine, la racine le rejoint (les pieds de la dernière image). */
function finPlongeon(m, k) {
  if (k.g?.type !== 'plongeon' || k.g.t < duree(k.g.nom) - 1e-6) return;
  const c = CLIPS[k.g.nom], i = (c.n - 1) * 6;
  const lx = (c.pieds[i] + c.pieds[i + 3]) / 200, lz = (c.pieds[i + 2] + c.pieds[i + 5]) / 200;
  versMonde(k.cap, lx, lz, t2);
  // (bola-app#32, lot A2) la racine rejoint les pieds, mais pas dans un autre corps (une sortie dans les pieds finit
  // contre l'attaquant) : elle s'arrête avant, sur le chemin
  let u = 1;
  for (let it = 0; it < 6; it++) {
    const x = k.p.x + t2.x * u, z = k.p.z + t2.z * u;
    if (!m.joueurs.some((o) => o !== k && !o.absent && o.mode !== 'sol' && hypot(o.p.x - x, o.p.z - z) < 0.7)) break;
    u -= 0.2;
  }
  k.p.x += t2.x * Math.max(0, u); k.p.z += t2.z * Math.max(0, u);
  finirGeste(k);
  k.sauts = (k.sauts ?? 0) + 1;
}

/**
 * (22/12) Les prises debout : où commence le clip (s, l'attente du début sautée), où il finit, et entre quelles images les
 * mains passent de la hauteur basse à la hauteur haute de la prise.
 */
const PRISES = {
  k_scoop: { depuis: 0.36, de: 0.55, a: 0.75, fin: 1.15 },
  k_block: { depuis: 0.2, de: 0.3, a: 1.3, fin: 9 },
  k_catch_std: { depuis: 0, de: 0.1, a: 0.42, fin: 0.95 },
  k_high: { depuis: 0.3, de: 0.45, a: 0.95, fin: 1.3 },
  k_catch: { depuis: 1.05, de: 1.15, a: 1.65, fin: 2.1 },
};
/** Une prise debout, mains sur la balle à l'instant reste (s), à la hauteur y ; appel : le pas de côté (m). */
function prendre(k, nom, y, reste, appel, tauxMax = 3) {
  const c = CLIPS[nom], P = PRISES[nom];
  let f = Math.round(P.de * FPS_CLIPS), best = Infinity;
  for (let i = f; i <= Math.min(c.n - 1, P.a * FPS_CLIPS); i++) { const e = Math.abs(c.mains[i * 3 + 1] / 100 - y); if (e < best) { best = e; f = i; } }
  const taux = clamp((f / FPS_CLIPS - P.depuis) / Math.max(0.08, reste), 0.8, tauxMax);
  const g = lancerGeste(k, nom, { taux, depuis: P.depuis / duree(nom), type: 'arret', fin: Math.min(duree(nom), P.fin, f / FPS_CLIPS + 0.9 * taux) });
  // (22/12 : son pas de côté dure jusqu'à la balle ; en un dixième de seconde, un pas ne fait pas plus de 35 cm)
  const t = clamp(reste, 0.12, 0.34), L = hypot(appel.x, appel.z), kp = L > 3.2 * t ? (3.2 * t) / L : 1;
  g.donnees = { appel: { x: appel.x * kp, z: appel.z * kp, t }, dy: clamp(y - c.mains[f * 3 + 1] / 100, -0.4, 0.4), tVise: f / FPS_CLIPS };
  return g;
}
/**
 * (22/12, Bola : « améliore les capacités des gardiens ») Une balle libre qui vient sur lui sans être une frappe (une passe
 * trop longue, un centre, un rebond) : il la cueille, au ras du sol, à la poitrine ou au-dessus de la tête, un pas de côté
 * s'il le faut. Avant, elle rebondissait sur ses tibias et il courait après.
 */
function cueillir(m, k, zb) {
  const b = m.balle, v = hypot(b.v.x, b.v.z);
  if (k.g || v < 2 || hypot(b.p.x, b.p.z - zb) > TERRAIN.surface + 1.5 || (b.dernier === k.i && m.t - b.dernierT < 0.8)) return false;
  const dx = k.p.x - b.p.x, dz = k.p.z - b.p.z, d = hypot(dx, dz);
  if (d > 6 || b.v.x * dx + b.v.z * dz < 0.55 * v * d) return false;
  const ux = b.v.x / v, uz = b.v.z / v;
  const r = predire(b, (q) => (k.p.x - q.p.x) * ux + (k.p.z - q.p.z) * uz <= 0.45, 0.5);
  if (!r || r.p.y > 2.25 || hypot(r.p.x, r.p.z - zb) > TERRAIN.surface) return false;
  // de côté : ce qui lui manque pour l'avoir dans l'axe de ses mains (0,6 m au plus, en un pas)
  const lat = (r.p.x - k.p.x) * -uz + (r.p.z - k.p.z) * ux;
  if (Math.abs(lat) > 0.75) return false;
  const nom = r.p.y < 0.55 ? 'k_scoop' : r.p.y < 1.5 ? 'k_catch_std' : 'k_high';
  if (r.t > (nom === 'k_high' ? 0.36 : 0.28)) return false; // (pas encore : il finit de se placer)
  const pas = clamp(lat, -0.6, 0.6);
  prendre(k, nom, r.p.y, r.t, { x: -uz * pas, z: ux * pas });
  m.ev('cueille', { j: k.i, nom });
  return true;
}

const vol = { x: 0, y: 0, z: 0 };
/**
 * (23/12) Le centre d'un corner est en l'air : une fois sur deux, il lit sa course et sort le prendre au-dessus des têtes (cueillir), au premier
 * point qu'il atteint avant les attaquants, à quatre mètres de sa ligne au plus ; sinon il reste dans son but. Un centre lobé passe au-dessus
 * de lui, un centre tendu au premier poteau arrive trop vite. Vrai s'il y va.
 */
function sortirCentre(m, k, zb) {
  const K = m.coin, b = m.balle, it = k.int;
  if (K.sortie === undefined) {
    K.sortie = null; K.lu = m.t + 0.16;
    if (m.rng.gardiens.u() < 0.55 * m.force[k.e]) for (let t = 0.36; t <= 1.1; t += 0.04) {
      balleApres(b, t, vol); vol.y = hauteurApres(b, t);
      if (vol.y > 2.2 || vol.y < 1.15 || Math.abs(vol.z - zb) > 4 || Math.abs(vol.z - zb) < 0.4) continue;
      if (0.3 + Math.max(0, hypot(vol.x - k.p.x, vol.z - k.p.z) - 0.4) / 4.6 > t) continue;
      if (m.joueurs.some((o) => !o.absent && o.e === K.e && hypot(o.p.x + 0.4 * t * o.v.x - vol.x, o.p.z + 0.4 * t * o.v.z - vol.z) < 0.7)) continue;
      K.sortie = { x: vol.x, z: vol.z, t: m.t + t }; m.ev('sortieCentre', { j: k.i }); break;
    }
  }
  const S = K.sortie;
  if (!S || m.t < K.lu || m.t > S.t + 0.1) return false;
  const dx = S.x - k.p.x, dz = S.z - k.p.z, d = hypot(dx, dz), v = d / Math.max(0.12, S.t - m.t - 0.12);
  it.regard = b.p; it.contenir = d < 0.8;
  if (d > 0.12) { it.dx = dx / d; it.dz = dz / d; it.allure = clamp(v / C.vTrot, 0.3, 1); it.sprint = clamp((v - C.vTrot) / (C.vSprint - C.vTrot), 0, 0.6); }
  return true;
}

/**
 * (23/12) Il a plus de temps qu'il n'en faut à ses mains pour être sur la balle r : il fait encore un pas vers elle. Parti trop tôt, elles
 * passaient devant, et tout son corps reculait en l'air pour les y ramener.
 */
function tropTot(k, r) {
  if (Math.abs(r.p.x - k.p.x) < 0.75) return false;
  const c = CLIPS.k_dive_l, e = ELANS.k_dive_l, D = 100 * (hypot(r.p.x - k.p.x, r.p.z - k.p.z) - 0.1);
  let i = Math.ceil(e * FPS_CLIPS) + 2;
  while (i < 45 && hypot(c.mains[i * 3], c.mains[i * 3 + 2]) < D) i++;
  return r.t > i / FPS_CLIPS - e + 0.05;
}

/** Le choix de l'arrêt, sur la trajectoire prédite r = { t, p, v }. */
function decider(m, k, r) {
  const T = r.p, reste = r.t;
  const lat = T.x - k.p.x;
  // (correctifs #32, D1 du contrôle du jeu) une balle haute à moins de 0,9 m de lui : le saut bras levés (k_high), avec son
  // appel de côté ; avant, seulement dans l'axe (0,6 m), et le saut n'était jamais joué
  const haute = T.y > 1.45 && T.y < 2.3 && Math.abs(lat) < 0.9 && CLIPS.k_high;
  if ((Math.abs(lat) < 0.6 && T.y < 2.1) || haute) {
    // (bola-app#26) dans l'axe : la parade couchée en bas (k_block), l'arrêt face à hauteur de poitrine
    // (k_catch_std), le saut sur une balle haute (k_high, sinon k_catch)
    // (22/12) une balle au ras du sol et pas trop forte : il la ramasse genou plié (k_scoop) au lieu de se coucher dessus
    const vr = hypot(m.balle.v.x, m.balle.v.z), douce = vr < 13 && T.y < 0.5 && reste > 0.16;
    const nom = haute ? 'k_high' : douce ? 'k_scoop' : T.y <= 0.9 ? 'k_block' : T.y <= 1.55 && CLIPS.k_catch_std ? 'k_catch_std' : CLIPS.k_high ? 'k_high' : 'k_catch';
    k.cap = dedansDe(k.e) > 0 ? 0 : Math.PI;
    prendre(k, nom, T.y, reste, { x: lat, z: 0 });
    m.ev('arret', { j: k.i, nom });
    return;
  }
  // trop tard : la balle passe dans moins de 0,2 s loin de lui. (bola-app#32, lot A2) Il plonge quand même (un vrai plongeon,
  // souvent trop court) ; battu sur ses appuis (k_miss) seulement si même ce plongeon-là ne mène pas ses mains vers la balle.
  // (23/12 : il part comme les autres, vers la balle, sans avoir déjà les bras à moitié tendus. Ses mains n'ont que le temps
  // qu'il a : un tir placé loin de lui passe au bout de ses gants, un tir sur lui, jamais. Avant, les coins étaient mieux
  // gardés que son propre corps)
  const tard = reste < 0.2;
  const meilleur = chercherPlongeon(k, T, reste);
  // (correctifs #32, D1 du contrôle du jeu) parti tard, il plonge quand même du côté de la balle, même court (un vrai
  // plongeon, qui peut la manquer) ; battu debout (k_miss) seulement s'il n'a aucun plongeon de ce côté. Avant : k_miss
  // dès que le plongeon ne menait pas les mains à 1,2 m de la balle, c'est-à-dire sur presque toutes les frappes proches
  if (!meilleur || (tard && meilleur.err > 3)) {
    m.ev('battu', { j: k.i });
    // (bola-app#32, lot A2 : battu en pleine course — une sortie —, il ne pivote plus d'un coup face au jeu, jusqu'à 110° en
    // une image : il est battu dans sa course)
    const face = dedansDe(k.e) > 0 ? 0 : Math.PI;
    if (CLIPS.k_miss && Math.abs(lat) < 2.5) { if (hypot(k.v.x, k.v.z) < 2 || Math.abs(enrouler(face - k.cap)) < 0.6) k.cap = face; lancerGeste(k, 'k_miss', { taux: 1.3, depuis: 0.25, type: 'battu', fin: duree('k_miss') * 0.8 }); }
    return;
  }
  k.cap = meilleur.cap;
  const g = lancerGeste(k, meilleur.nom, { taux: meilleur.taux, type: 'plongeon', depuis: meilleur.elan / duree(meilleur.nom) });
  const appel = clamp(meilleur.appel, -0.5, 0.5);
  g.donnees = { appel: { x: (meilleur.tx / meilleur.rt) * appel, z: (meilleur.tz / meilleur.rt) * appel, t: clamp(reste * 0.9, 0.15, 0.28) }, err: meilleur.err, dy: meilleur.dy, tVise: meilleur.i / FPS_CLIPS };
  m.ev('plongeon', { j: k.i, nom: meilleur.nom, err: meilleur.err, tard, x: T.x, y: T.y, t: reste });
  m.stats.plongeons++;
}

/**
 * Le plongeon qui amène les mains au point de passage T à l'instant prédit (reste, s) : le clip (haut k_dive, ou bas
 * k_low pour une balle sous 0,75 m), l'image où les mains y sont, le cap (le gardien reste face au jeu, 75° au plus), le
 * rythme (0,8 à 1,3 fois la capture) et l'appel (0,5 m au plus) ; chaque clip saute sa prise d'élan (ELANS). Renvoie le
 * meilleur, ou null.
 */
function chercherPlongeon(k, T, reste) {
  let meilleur = null;
  const face = dedansDe(k.e) > 0 ? 0 : Math.PI;
  const tmax = TAUX_MAX;
  const noms = T.y < 0.75 && CLIPS.k_low_l ? ['k_dive_r', 'k_dive_l', 'k_low_r', 'k_low_l'] : ['k_dive_r', 'k_dive_l'];
  for (const nom of noms) {
    const c = CLIPS[nom];
    const ELAN = ELANS[nom] ?? ELANS.k_dive_r;
    for (let i = nom.startsWith('k_low') ? Math.ceil(ELAN * FPS_CLIPS) + 2 : Math.max(9, Math.ceil(ELAN * FPS_CLIPS) + 2); i < Math.min(c.n, 46); i++) {
      const hx = c.mains[i * 3] / 100, hy = c.mains[i * 3 + 1] / 100, hz = c.mains[i * 3 + 2] / 100;
      const rho = hypot(hx, hz);
      const tx = T.x - k.p.x, tz = T.z - k.p.z, rt = hypot(tx, tz);
      const cap = enrouler(atan2(tx, tz) - atan2(hx, hz));
      const ecartFace = Math.abs(enrouler(cap - face));
      if (ecartFace > 1.3) continue;
      const taux = (i / FPS_CLIPS - ELAN) / Math.max(0.05, reste - 0.02);
      const pTaux = taux > tmax ? (taux - tmax) * 2 : taux < 0.8 ? (0.8 - taux) : 0;
      const dy = clamp(T.y - hy, -0.4, 0.5);
      // (correctifs #32 : la parade basse sur le côté, k_low, pour les balles basses ; au-dessus de 0,45 m, le vrai plongeon
      // k_dive l'emporte à erreur égale, à plus de 1 m de lui ; il n'était jamais joué)
      const err = Math.max(0, Math.abs(rt - rho) - 0.5) + Math.abs(hy + dy - T.y) * 0.8 + pTaux + ecartFace * 0.05 + (nom.startsWith('k_low') && T.y > 0.45 && Math.abs(T.x - k.p.x) > 1 ? 0.3 : 0);
      if (!meilleur || err < meilleur.err) meilleur = { nom, i, cap, taux: clamp(taux, 0.8, tmax), err, appel: rt - rho, tx, tz, rt, dy, elan: ELAN };
    }
  }
  return meilleur;
}

/** Le chemin d'un appel à la part u de sa durée : parti à la vitesse d'avant (v0 : m sur toute la durée), arrêté D m plus loin. */
const chemin = (u, v0, D) => v0 * u * (1 - u) * (1 - u) + D * u * u * (3 - 2 * u);
/**
 * Le gardien pendant un arrêt : l'appel de départ (seul déplacement de la racine), puis immobile. (22/12 : il part de sa course
 * et s'arrête en douceur ; avant, de 0 à 3,3 m/s en une image, puis arrêté net 0,15 s plus tard.)
 */
export function pasCorpsGardien(k, dt) {
  const g = k.g;
  if (!g || (g.type !== 'plongeon' && g.type !== 'arret' && g.type !== 'battu')) return false;
  g.age += dt; g.t += dt * g.taux;
  const a = g.donnees?.appel;
  if (a) {
    const de = a.de ?? 0, u0 = clamp((g.age - dt - de) / a.t, 0, 1), u1 = clamp((g.age - de) / a.t, 0, 1);
    k.v.x = (chemin(u1, g.vx0 * a.t, a.x) - chemin(u0, g.vx0 * a.t, a.x)) / dt; k.v.z = (chemin(u1, g.vz0 * a.t, a.z) - chemin(u0, g.vz0 * a.t, a.z)) / dt;
  } else { const s = hypot(k.v.x, k.v.z), f = s > 0 ? Math.max(0, s - C.freinPlante * dt) / s : 0; k.v.x *= f; k.v.z *= f; }
  k.p.x += k.v.x * dt; k.p.z += k.v.z * dt;
  if ((g.type === 'arret' || g.type === 'battu') && g.t >= g.fin) finirGeste(k);
  return true;
}

/** Le point du corps le plus près de (x, y, z), dans out, et à combien il en est (m). h : ses mains. */
function surCorps(k, h, x, y, z, out) {
  const g = k.g;
  let ax = k.p.x, ay = 0.25, az = k.p.z;
  if (g && CLIPS[g.nom]?.pieds) {
    piedA(g.nom, g.t, 0, t2); const lx = t2.x, ly = t2.y, lz = t2.z;
    piedA(g.nom, g.t, 1, t2);
    versMonde(k.cap, (lx + t2.x) / 2, (lz + t2.z) / 2, t3);
    ax = k.p.x + t3.x; ay = Math.max(0.15, (ly + t2.y) / 2); az = k.p.z + t3.z;
  }
  const ex = h.x - ax, ey = h.y - ay, ez = h.z - az, E2 = ex * ex + ey * ey + ez * ez;
  const w = E2 > 1e-9 ? clamp(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / E2, 0, 1) : 0;
  out.x = ax + ex * w; out.y = ay + ey * w; out.z = az + ez * w;
  let d = hypot(x - out.x, y - out.y, z - out.z);
  if (!g || g.type !== 'plongeon') {
    const yb = clamp(y, 0.3, 1.65), dt = hypot(x - k.p.x, y - yb, z - k.p.z) - 0.04;
    if (dt < d) { d = dt; out.x = k.p.x; out.y = yb; out.z = k.p.z; }
  }
  return d;
}

/** Le contact du ballon avec les mains et le corps du gardien, sur le segment du pas. */
export function contactGardien(m, k, p0) {
  const b = m.balle;
  if (b.garde != null || k.mode === 'sol') return false;
  if (b.dernier === k.i && m.t - b.dernierT < 0.4) return false;
  // les gardiens ne jouent qu'avec les mains dans leur surface
  if (hypot(b.p.x, b.p.z - butDe(k.e)) > TERRAIN.surface + 0.5) return false;
  const h = mainsMonde(k, t1);
  // (battu, k_miss : ses mains partent trop tard, elles ne comptent pas ; seul le corps peut encore la contrer)
  if (k.g?.type === 'battu') h.y = -9;
  // la plus courte distance du segment p0 → p au centre des mains
  const sx = b.p.x - p0.x, sy = b.p.y - p0.y, sz = b.p.z - p0.z;
  const L2 = sx * sx + sy * sy + sz * sz;
  const u = L2 > 1e-9 ? clamp(((h.x - p0.x) * sx + (h.y - p0.y) * sy + (h.z - p0.z) * sz) / L2, 0, 1) : 1;
  let cx = p0.x + sx * u, cy = p0.y + sy * u, cz = p0.z + sz * u;
  const d = hypot(cx - h.x, cy - h.y, cz - h.z);
  // le corps : une capsule des pieds aux mains (0,15 m de rayon ; en plongeon, c'est le corps étendu), et debout le
  // buste, une capsule verticale de 0,3 à 1,65 m
  const dc = surCorps(k, h, cx, cy, cz, t4), qx = t4.x, qy = t4.y, qz = t4.z; // (le point de son corps le plus près de la balle : elle rebondit sur lui)
  const RM = 0.14; // le rayon des gants (les deux mains ensemble)
  if (d > RM + R && dc > 0.15 + R) return false;
  let dejaDedans = false; // les gants sont venus sur la balle (elle était déjà dans leur sphère au début du pas)
  // le point d'entrée dans la sphère des mains (et non le point le plus proche, qui peut être déjà derrière les gants)
  if (d <= RM + R && L2 > 1e-9) {
    const fx = p0.x - h.x, fy = p0.y - h.y, fz = p0.z - h.z, rr = RM + R;
    const bq = 2 * (fx * sx + fy * sy + fz * sz), c = fx * fx + fy * fy + fz * fz - rr * rr;
    const disc = bq * bq - 4 * L2 * c;
    const s0 = c <= 0 ? 0 : disc > 0 ? clamp((-bq - Math.sqrt(disc)) / (2 * L2), 0, 1) : u;
    cx = p0.x + sx * s0; cy = p0.y + sy * s0; cz = p0.z + sz * s0;
    dejaDedans = c <= 0;
  }
  const vr = hypot(b.v.x - k.v.x, b.v.y, b.v.z - k.v.z);
  // une balle lente qui vient dans ses jambes : il la ramasse (23/12 : s'il est déjà dans un geste, il la garde et finit ce geste ; avant, un
  // gardien en plein plongeon se retrouvait debout d'un coup, courbé pour la ramasser)
  if (vr < 4) { if (b.p.y < 1.6) { capter(m, k, b.p.y < 0.5 && !k.g ? 'k_scoop' : null); return true; } return false; }
  // la balle est ramenée au point de contact du segment (elle ne traverse pas les gants)
  b.p.x = cx; b.p.y = Math.max(R, cy); b.p.z = cz;
  const mains = d <= RM + R;
  // la distance de la trajectoire (la droite de la balle, pas seulement le bout du pas) au centre des gants : au
  // premier contact, la balle n'est qu'au bord de leur sphère ; c'est ce passage qui dit « dans les mains » ou « du bout
  // des doigts »
  let dl = d;
  {
    const vl = hypot(b.v.x, b.v.y, b.v.z);
    if (vl > 1e-6) {
      const ux = b.v.x / vl, uy = b.v.y / vl, uz = b.v.z / vl, qx = h.x - p0.x, qy = h.y - p0.y, qz = h.z - p0.z;
      dl = hypot(qy * uz - qz * uy, qz * ux - qx * uz, qx * uy - qy * ux);
    }
  }
  const centre = dl < 0.12 + R * 0.5;
  // (22/12) une balle haute et douce (un centre, une cloche) se prend aussi au-dessus de la tête ; molle, elle ne s'échappe pas
  // (et pendant une prise debout, une balle pas trop forte à moins de 45 cm de ses mains est à lui : ses mains y vont, le
  // corps est derrière ; avant, elle rebondissait sur ses pieds et repartait)
  const prise = k.g?.type === 'arret' && vr < 13 && d < 0.45;
  if (prise || (mains && ((centre && vr < 18.5 && cy < (vr < 13 ? 2.3 : 1.6)) || vr < 9))) { capter(m, k, null); return true; } // (17/12 soir : 16 avant, il relâchait trop)
  // (23/12) du bout des doigts, mais elle va droit sur son buste, derrière ses gants : c'est lui qui l'arrête (elle lui passait au travers)
  let doigts = mains && dl > RM + R * 0.4, corps = !mains;
  if (doigts) {
    const vl = hypot(b.v.x, b.v.y, b.v.z) || 1;
    for (let a = 0.1; a < 0.55 && doigts; a += 0.09) if (surCorps(k, h, cx + (b.v.x / vl) * a, cy + (b.v.y / vl) * a, cz + (b.v.z / vl) * a, t4) < 0.18) { doigts = false; corps = true; }
  }
  // repoussée : la normale des gants (ou du corps), vers l'extérieur du but
  // (23/12 : du corps, le point touché ; avant, toujours celle des gants : une balle dans le ventre d'un gardien couché glissait dessus et
  // entrait à la même vitesse)
  let nx = cx - (!corps ? h.x : mains ? t4.x : qx), ny = cy - (!corps ? h.y : mains ? t4.y : qy), nz = cz - (!corps ? h.z : mains ? t4.z : qz);
  const nl = hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const dedans = dedansDe(k.e);
  const rng = m.rng.gardiens;
  if (doigts) {
    // du bout des doigts : la balle est déviée de 5 à 20°, presque sans perte
    const dev = (5 + 15 * rng.u()) * (Math.PI / 180) * Math.sign(cx - k.p.x || 1) * -dedans;
    const c = cos(dev), s = sin(dev);
    const vx = b.v.x * c + b.v.z * s, vz = -b.v.x * s + b.v.z * c;
    b.v.x = vx * 0.85; b.v.z = vz * 0.85; b.v.y = b.v.y * 0.85 + 0.6;
    m.ev('parade', { j: k.i, doigts: true });
  } else {
    const e = 0.35 + 0.15 * rng.u();
    if (dejaDedans) { const vl = hypot(b.v.x, b.v.y, b.v.z) || 1; nx = -b.v.x / vl; ny = -b.v.y / vl; nz = -b.v.z / vl; }
    let vn = b.v.x * nx + b.v.y * ny + b.v.z * nz;
    // un contact de côté (le corps) : la balle est arrêtée de face
    if (vn > -0.3 * hypot(b.v.x, b.v.y, b.v.z)) { const vl = hypot(b.v.x, b.v.y, b.v.z) || 1; nx = -b.v.x / vl; ny = -b.v.y / vl; nz = -b.v.z / vl; vn = -vl; }
    if (vn < 0) { b.v.x -= (1 + e) * vn * nx; b.v.y -= (1 + e) * vn * ny; b.v.z -= (1 + e) * vn * nz; }
    // vers l'extérieur, loin de la cage
    b.v.x += Math.sign(cx || 1) * 2.2; b.v.z += dedans * 1.5; b.v.y = Math.max(b.v.y, 1 + rng.u() * 1.5);
    m.ev('parade', { j: k.i, doigts: false });
  }
  b.w.x *= 0.5; b.w.y *= 0.5; b.w.z *= 0.5;
  b.dernier = k.i; b.dernierT = m.t; b.possesseur = null; b.tir = null; b.recepteur = null;
  m.stats.arrets++;
  return true;
}

function capter(m, k, nom) {
  const b = m.balle;
  const tir = !!b.tir;
  b.garde = k.i; b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
  b.possesseur = null; b.tir = null; b.recepteur = null; b.dernier = k.i; b.dernierT = m.t;
  if (nom) { lancerGeste(k, nom, { taux: 1.5, depuis: PRISES[nom].depuis / duree(nom), type: 'arret', fin: PRISES[nom].fin }); }
  k.attente = m.rng.gardiens.entre(0.7, 1.5);
  if (tir) m.stats.arrets++;
  m.ev('capte', { j: k.i, tir });
}

/** (14/12) Sortie de but : la balle revient dans les mains du gardien, qui relance. */
export function donnerAuGardien(m, k) {
  const b = m.balle;
  b.garde = k.i; b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
  b.possesseur = null; b.tir = null; b.recepteur = null; b.dernier = k.i; b.dernierT = m.t;
  k.attente = m.rng.gardiens.entre(0.9, 1.6);
}

/**
 * (22/12) La place de la balle dans les mains pendant une relance, relevée paume par paume sur les captures : [temps du
 * clip, x (à sa gauche), y, z (devant)], en cm. Le lancer : la main droite passe derrière la tête et lâche devant, haut ; le
 * coup de pied : tendue de la main gauche, lâchée, frappée du droit en retombant. Avant, la balle suivait le milieu des
 * deux mains : bras écartés, elle passait à travers le corps, et partait bien avant le geste.
 */
const TRAJETS = {
  k_throw: [[0, 2, 95, 38], [0.3, -12, 102, 40], [0.5, -38, 111, 11], [0.6, -39, 114, 3], [0.8, -24, 143, 3], [0.9, -33, 145, -4], [1, -44, 126, -24], [1.1, -28, 92, -45], [1.2, -4, 86, -62], [1.3, -2, 118, -75], [1.4, -25, 178, -26], [1.45, -26, 189, 24], [1.5, -22, 181, 66]],
  k_kick: [[0, 2, 95, 38], [0.7, -14, 96, 38], [0.9, -20, 92, 42], [1, -25, 86, 45], [1.2, -27, 66, 54], [1.4, -33, 62, 60], [1.6, -36, 64, 62], [1.8, -40, 57, 62], [1.95, -43, 44, 61], [2.08, -44, 27, 60]],
};
/** Quand la balle quitte la main ou le pied (s de clip), et où commence le clip. */
const RELANCES = { k_throw: { depart: 1.47, depuis: 0.42, taux: 1.55, fin: 2.1 }, k_kick: { depart: 2.08, depuis: 0.75, taux: 1.6, fin: 2.75 } };
/** La balle tenue contre la poitrine (m, repère du joueur). */
const POITRINE = { x: 0, y: 1.12, z: 0.3 };
function surTrajet(T, t, out) {
  let i = 0; while (i < T.length - 2 && t >= T[i + 1][0]) i++;
  const a = T[i], c = T[i + 1], u = clamp((t - a[0]) / (c[0] - a[0]), 0, 1);
  out.x = (a[1] + (c[1] - a[1]) * u) / 100; out.y = (a[2] + (c[2] - a[2]) * u) / 100; out.z = (a[3] + (c[3] - a[3]) * u) / 100;
  return out;
}
/**
 * Tenue de balle : dans les mains de l'arrêt (le clip), puis contre la poitrine ; pendant une relance, dans la main qui
 * lance. D'une place à la suivante, l'écart se referme en 0,23 s (le temps que ses mains
 * descendent à une balle au sol) : la balle ne saute jamais. k.tenue : { cle, x, y, z (l'écart,
 * repère du joueur), t }.
 */
export function tenirBalle(m) {
  const b = m.balle;
  if (b.garde == null) return;
  const k = m.joueurs[b.garde], g = k.g;
  const cle = g?.type === 'relance' && TRAJETS[g.nom] ? g.nom : g && CLIPS[g.nom]?.mains ? 'mains' : 'poitrine';
  if (cle === 'poitrine') { t1.x = POITRINE.x; t1.y = POITRINE.y; t1.z = POITRINE.z; } else if (cle === 'mains') {
    mainsMonde(k, t3); versLocal(k, t3.x, t3.z, t1); t1.y = t3.y;
  } else surTrajet(TRAJETS[cle], g.t, t1);
  const T = (k.tenue ??= { cle: null, x: 0, y: 0, z: 0, t: 0 });
  if (T.cle !== cle) { versLocal(k, b.p.x, b.p.z, t2); T.cle = cle; T.x = t2.x - t1.x; T.y = b.p.y - t1.y; T.z = t2.z - t1.z; T.t = 0; }
  T.t += PAS;
  const u = clamp(T.t / 0.23, 0, 1), f = 1 - u * u * (3 - 2 * u);
  versMonde(k.cap, t1.x + T.x * f, t1.z + T.z * f, t2);
  b.p.x = k.p.x + t2.x; b.p.y = Math.max(R, t1.y + T.y * f); b.p.z = k.p.z + t2.z;
  b.v.x = k.v.x; b.v.y = 0; b.v.z = k.v.z;
}
/** Un point du monde dans le repère d'un joueur (x : à sa gauche, z : devant lui). */
function versLocal(k, x, z, out) {
  const dx = x - k.p.x, dz = z - k.p.z, c = cos(k.cap), s = sin(k.cap);
  out.x = dx * c - dz * s; out.z = dx * s + dz * c;
  return out;
}
/** Quelles mains tiennent la balle (rendu : les deux, la droite qui lance, la gauche qui la tend au pied). */
export function mainsSurBalle(k, b) {
  if (b.garde !== k.i) return null;
  const g = k.g;
  if (g?.type !== 'relance') return 'deux';
  if (g.nom === 'k_kick') return g.t < 0.92 ? 'deux' : g.t < 1.62 ? 'gauche' : null;
  return g.t < 0.52 ? 'deux' : 'droite';
}

const PRES = 4; // m : pas de relance à celui qui est plus près
function relancer(m, k) {
  const dedans = dedansDe(k.e);
  const cible = (k.versJ != null && !m.joueurs[k.versJ].absent ? m.joueurs[k.versJ] : null) ?? choisirPartenaire(m, k, 0, dedans, Math.PI, PRES);
  if (!cible) { k.attente = 0.5; return; }
  lancer(m, k, cible, false);
}
/** À la main, ou au pied (demandé, ou quand le partenaire est loin). */
function lancer(m, k, cible, auPied) {
  const d = hypot(cible.p.x - k.p.x, cible.p.z - k.p.z), nom = auPied || d > 14 ? 'k_kick' : 'k_throw', P = RELANCES[nom];
  lancerGeste(k, nom, { taux: P.taux, depuis: P.depuis / duree(nom), rm: true, echelle: 0.45, type: 'relance', fin: P.fin, donnees: { cible: cible.i, depart: P.depart } });
}

/** Le lancer ou le coup de pied : il finit de se tourner vers sa cible pendant l'élan, et la balle part quand la main la lâche. */
function pasRelance(m, k) {
  const g = k.g, b = m.balle, c = m.joueurs[g.donnees.cible];
  if (g.donnees.parti) return;
  k.int.regard = { x: c.p.x, z: c.p.z, y: 1.2 };
  const pied = g.nom === 'k_kick', reste = Math.max(PAS, (g.donnees.depart - g.t) / g.taux);
  const dc = enrouler(atan2(c.p.x + c.v.x * 0.5 - k.p.x, c.p.z + c.v.z * 0.5 - k.p.z) - k.cap);
  k.cap = enrouler(k.cap + clamp(dc / Math.max(3, reste / PAS), -3 * PAS, 3 * PAS)); g.cap0 = k.cap;
  if (g.t < g.donnees.depart) return;
  g.donnees.parti = true;
  // (23/12 : en main, il peut dégager au pied vers quelqu'un de plus près que 14 m : une cloche qui retombe sur lui)
  const d = hypot(c.p.x - b.p.x, c.p.z - b.p.z), cloche = pied && d < 14 ? clamp(0.62 + d * 0.045, 0.9, 1.3) : 0;
  const v = cloche ? d / cloche : pied ? clamp(8 + d * 0.45, 10, 18) : clamp(4.6 + d * 0.46, 6, 11);
  // le vol jusqu'au premier rebond : juste devant le partenaire (le lancer), ou un long ballon à hauteur d'homme (le pied)
  const vol = pied ? 0 : Math.max(0.3, (d - 1.4) / v), av = cloche ? cloche * 0.7 : pied ? 0.6 : vol * 0.8;
  const tx = c.p.x + c.v.x * av - b.p.x, tz = c.p.z + c.v.z * av - b.p.z, L = hypot(tx, tz) || 1;
  b.garde = null;
  b.v.x = (tx / L) * v; b.v.z = (tz / L) * v;
  b.v.y = cloche ? 0.5 * 9.81 * cloche - (b.p.y - R) / cloche : pied ? 5 + d * 0.12 : clamp(0.5 * 9.81 * vol - (b.p.y - R) / vol, -4.5, 3.6);
  b.w.x = (b.v.z / R) * 0.4; b.w.y = 0; b.w.z = (-b.v.x / R) * 0.4;
  b.dernier = k.i; b.dernierT = m.t; b.recepteur = c.i; b.possesseur = null;
  m.stats.passes++;
  m.ev('relance', { j: k.i, pied });
}

export { LB };
