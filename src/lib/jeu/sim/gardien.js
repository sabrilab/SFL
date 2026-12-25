// Les gardiens (bola-app#23) : placement, lecture du tir, parades, capter ou repousser, relance.
//
//   · Placement : sur la bissectrice entre la balle et les deux poteaux (surAngle), à 0,7-1,6 m de sa ligne selon la distance de la
//     balle, plus haut quand le jeu est loin (23/12), face au jeu, en pas glissés (garde.js) ; sortie face à un porteur seul à moins de 9 m
//     (jusqu'à 3,2 m de la ligne).
//   · Avant le tir (23/12) : quand un adversaire arme sa frappe, il fait son petit saut et retombe sur ses appuis au moment où le pied
//     touche la balle (veiller, k.saute).
//   · Lecture : après un temps de réaction à graine (0,23-0,32 s, un peu plus de près ; il laisse toujours 0,14 s de vol à la
//     balle, et 0,12 s au moins de réaction ; une balle enroulée se lit 0,07 s plus tard), la trajectoire est PRÉDITE toutes
//     les 30 ms avec le même intégrateur que le ballon (traînée, effet, rebonds), sans hasard : où elle passera devant lui, et quand
//     (interception). Il voit le côté un dixième de seconde avant le point exact : il se charge sur la jambe de ce côté et fait un pas
//     (k.charge). À côté ou au-dessus : il regarde passer. La balle est encore loin : il se place, et attend le dernier moment pour
//     partir (tropTot). Un tir fort et placé passe au bout de ses gants (enRetard, LECTURE).
//   · La parade (decider, gardien-parades.js) : calculée pour que ses gants soient sur la balle à l'instant où elle passe, dans ce que ses
//     jambes et ses bras permettent. De face, au-dessus de la tête, au ras du sol ; la fente et le pied près de lui ; la croix de tout près ;
//     le plongeon, à deux mains, ou d'une seule quand elle est loin. Le tir suivant, il est déjà debout, ou il tend le bras d'où il est.
//   · Seul face à lui (24/12) : sur une frappe de trois mètres, il s'étale quand l'autre arme, pas à chaque fois (barrer) ; elle l'a déjà passé : une
//     jambe part, il ne plonge pas derrière elle ; un piqué : il se tourne, court vers son but et saute la chasser d'une main (parDessus, reculer) ;
//     un porteur dos au but, à un pas : il le gêne d'un appui sur l'autre, puis le contourne (gener) ; il ne va dans ses pieds que si elle se montre.
//   · Contact : la balle est testée contre ses gants et contre tout son corps (buste, bras, jambes), tels qu'ils sont à cet instant, sur le
//     segment du pas. Captée selon la parade (jusqu'à 18,5 m/s de face, 12,5 en plongeant, 8 d'une main) ; repoussée sinon, vers
//     l'extérieur du but ; du bout des doigts : déviée de 5 à 20°. Pas de tirage au sort : c'est la géométrie qui décide.
//   · Après : la balle contre la poitrine, il se relève, deux pas en avant, tourné vers un partenaire (tenir) ; puis à la main (k_throw,
//     avec son root motion) ou au pied (k_kick, au-delà de 14 m) : la balle suit la main qui la porte (TRAJETS) et part
//     quand elle la lâche ; sortie sur une balle libre de sa surface s'il y arrive le premier.
//   · (23/12) En main (main-gardien.js) : src, l'intention de celui qui le tient. Le stick le place ; « plonger » le fait partir
//     de son côté dès que la balle est frappée, un pas d'appel avant (prendreAppel, devancer) ; la balle dans les mains, il
//     choisit à qui il la donne (tenirMain).
import { PAS, CORPS as C, BALLON, BUT_DL, BUT_H, TERRAIN, butDe, LB } from './constantes.js';
import { lancerGeste, versMonde, clamp, enrouler, duree, finirGeste } from './corps.js';
import { balleApres, ecraser, hauteurApres, predire } from './ballon.js';
import { balleHaute } from './centres.js';
import { choisirPartenaire, estFrappe, partenaireVise } from './gestes.js';
import { CORPS_G, corpsNeuf, corpsParade, deuxMains, garder, portee, preparer, recaler } from './gardien-parades.js';
import { GARDIEN, deplacer, lanceDe, pousse } from './main-gardien.js';
import { atan2, cos, hypot, sin } from './maths.js';
import { cacheMur } from './mur.js';

const R = BALLON.R;
// (23/12) ce qui lui manque sur une frappe (enRetard), en secondes, à 20 m/s et à 10 m de lui (écart type), et le plus grand ; rien à moins de
// `sur` m de lui, tout à `sur + large` ; il ne part en retard que de cette part-là (`lent`), le reste lui manque au bout des gants (`court`, m/s)
const LECTURE = { tard: 0.4, max: 0.5, pres: 2, plein: 10, corrige: 16, loin: 24, sur: 0.5, large: 0.4, lent: 0.25, court: 2.4 };
/** Où il prend la balle : à 30 cm devant lui. Sa vue du côté, un peu avant celle du point exact. Quand il part : à tant de s de la balle au plus tôt. */
const LIT = { devant: 0.3, cote: 0.13, pret: 0.06, debout: 0.27, plonge: 0.35, saute: 0.15 };
const V = () => ({ x: 0, y: 0, z: 0 }), t1 = V(), t2 = V(), t3 = V(), t4 = V();

// ── son corps, à cet instant ──
const corps = corpsNeuf();
/** Debout, prêt, sans parade en cours : les mains devant lui, les pieds de part et d'autre. */
const repos = Object.assign(corpsNeuf(), { y: CORPS_G.pret, epaule: { x: 0, y: CORPS_G.pret + CORPS_G.epaule, z: 0.08 }, tete: { x: 0, y: CORPS_G.pret + CORPS_G.tete, z: 0.12 }, m: { x: 0, y: 0.86, z: 0.4 }, mS: { x: 0.25, y: 0.86, z: 0.4 }, mO: { x: -0.25, y: 0.86, z: 0.4 }, pS: { x: 0.2, y: 0.1, z: 0 }, pO: { x: -0.2, y: 0.1, z: 0 } });
/** Tout son corps (gardien-parades.js), vu de l'aplomb de son bassin. */
const corpsDe = (k) => { const D = k.g?.donnees?.parade; return D ? corpsParade(D, k.g.t, corps) : repos; };
/** Un point de ce corps dans le monde. */
function auMonde(k, q, out) {
  const l = q.x * (k.g?.donnees?.parade?.c ?? 1), s = sin(k.cap), c = cos(k.cap);
  out.x = k.p.x + l * c + q.z * s; out.y = q.y; out.z = k.p.z - l * s + q.z * c;
  return out;
}
/** Jusqu'où vont ses gants, entre ses poteaux (m, du milieu du but). */
const ENTRE = BUT_DL - BALLON.poteauR - 0.08;
/**
 * Son bras, de son aplomb à la main q, bute-t-il sur un poteau : le croise-t-il, à moins de vingt centimètres de la ligne ? (25/12) Il passe devant sans le
 * toucher, et il est libre quand il n'est pas entre ses poteaux. On ne regardait que la main : sorti ramasser une balle à cinq mètres du poteau, au bord
 * de sa ligne, ses gants se retrouvaient au poteau, et la balle avec eux, trois mètres et demi plus loin.
 */
function buteAuPoteau(k, q) {
  const s = q.x > 0 ? 1 : -1, x0 = s * k.p.x, x = s * q.x;
  return x > ENTRE && x0 < ENTRE && q.y < BUT_H + 0.1 && Math.abs(k.p.z + ((q.z - k.p.z) * (ENTRE - x0)) / (x - x0) - butDe(k.e)) < 0.2;
}
/** Sur sa ligne, ses gants s'arrêtent au poteau : ils ne le traversent pas. */
function auPoteau(k, out) { if (buteAuPoteau(k, out)) out.x = out.x > 0 ? ENTRE : -ENTRE; return out; }
/** Ses mains dans le monde (x, y, z) : leur milieu, ou celle qui va seule à la balle. */
export const mainsMonde = (k, out) => auPoteau(k, auMonde(k, corpsDe(k).m, out));

const dedansDe = (e) => -Math.sign(butDe(e)); // vers le terrain

/** L'intention du gardien, et ses décisions (appelé avant la locomotion). src : l'intention de celui qui le tient en main, ou null. */
export function pasGardien(m, k, src = null) {
  const b = m.balle, zb = butDe(k.e);
  const it = k.int;
  it.dx = 0; it.dz = 0; it.allure = 0; it.sprint = 0; it.contenir = true; it.regard = b.p; it.protege = false; it.charge = false; it.vaBalle = false; it.cherche = false; it.action = null; it.v = 0; it.lacet = null;
  k.lecture ??= null;

  // il tient la balle : il se relève, la serre contre lui, avance d'un ou deux pas en cherchant un partenaire, puis relance
  if (b.garde === k.i) {
    k.saute = null; k.charge = null;
    tenir(m, k, src);
    return;
  }
  k.enMain = null; k.vers = null; if (k.tenue) k.tenue.cle = null;
  k.attente = m.rng.gardiens.entre(0.6, 1.3);

  // une parade en cours : il la finit ; un autre tir, il est déjà sur ses jambes : une autre parade ; encore au sol : un bras
  if (k.g && (k.g.type === 'plongeon' || k.g.type === 'arret' || k.g.type === 'battu')) {
    const D = k.g.donnees?.parade, neuf = b.tir && b.tir.e !== k.e && b.garde == null && b.tir.t0 > (k.g.donnees?.t0 ?? 0);
    if (k.g.donnees?.devine) devancer(m, k);
    if (!neuf || !D) return;
    // (étalé devant le tireur : c'est elle qui vient sur lui ; par-dessus, il lui faut d'abord se relever)
    if (k.g.donnees.barrage && k.g.t < D.T + (b.p.y > 1.1 && hypot(b.v.x, b.v.z) < RECUL.lente ? BARRAGE.genou : BARRAGE.tient)) return;
    if (k.g.t > D.T + 0.05 && k.g.type === 'arret') finirGeste(k);
    else if (k.g.t > D.Tr + 0.6 * (D.fin - D.Tr)) finirGeste(k);
    else { tendreLeBras(m, k, D); return; }
  }
  // (23/12) en main : plonger, tout de suite si la balle est frappée, sinon il prend son appel et part avec elle
  const main = pousse(src);
  // (il court déjà vers son but après un piqué : l'appui, c'est le saut, et il l'aura)
  if (src?.action?.type === 'plonger' && k.recul && k.recul.t0 === b.tir?.t0) k.recul.prend = true;
  else if (src?.action?.type === 'plonger' && !k.g) {
    const x = src.action.dx ?? 0, cote = Math.abs(x) > 0.3 ? Math.sign(x) : 0;
    if (!k.appel) k.appel = { cote, t: 0 };
    else if (cote) k.appel.cote = cote; // (le côté arrive après l'appui : le doigt qui glisse depuis le bouton)
  }
  if (k.appel && (k.g || !src)) k.appel = null;
  if (k.appel && prendreAppel(m, k)) return;

  veiller(m, k, !!src);
  if (k.g) return;
  // (un corner contre lui : le corps ouvert vers sa surface, il ne tourne que la tête vers la balle)
  if (m.arret?.genre === 'corner' && m.arret.e !== k.e) { const V = (k.ouvert ??= { x: 0, y: 1, z: 0 }); V.x = b.p.x * 0.45; V.z = zb + dedansDe(k.e) * 5; it.regard = V; }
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
      const vol = (passage(m, k)?.t ?? fin?.t ?? 9) + (m.t - t.t0), base = (m.rng.gardiens.entre(0.23, 0.32) + pres) / (m.force[k.e] * k.k.reflexe); // (17/12 soir, « améliore le gardien » : 0,26 à 0,36 avant)
      // (24/12) une balle moins forte, il la voit venir : il se garde le temps d'un vrai plongeon. Une enroulée de sept mètres (0,45 s de vol) le trouvait planté,
      // et il écartait les bras quand elle était sur lui
      const laisse = 0.12 + 0.05 * clamp((21 - hypot(b.v.x, b.v.z)) / 5, 0, 1);
      k.lecture = { t0: t.t0, reaction: Math.min(base + courbe, Math.max(0.15, vol - laisse)) + cacheMur(m, k), pique: 0.95 * base, tard: enRetard(m, k), prochaine: 0, fait: false, pred: null, vu: false, de: hypot(b.p.x - k.p.x, b.p.z - k.p.z) };
      k.charge = null;
    }
    const L = k.lecture;
    const age = m.t - t.t0;
    if (k.recul?.t0 === t.t0 || (!L.fait && !k.g && age >= Math.max(L.reaction, L.pique) && parDessus(m, k, zb))) { if (!k.g) reculer(m, k, zb); return; }
    // il voit de quel côté elle part avant de savoir où elle passera : il se charge sur la jambe de ce côté
    if (!L.vu && age >= Math.max(LIT.pret, L.reaction - LIT.cote)) {
      L.vu = true; const r = passage(m, k);
      if (r) { L.pred = r; const l = deCote(k, r.p.x, r.p.z); if (Math.abs(l) > 0.2) k.charge = { c: l > 0 ? 1 : -1, t: m.t }; }
    }
    if (!L.fait && age >= L.reaction && m.t >= L.prochaine) {
      L.prochaine = m.t + 0.03;
      const r = passage(m, k); L.pred = r;
      if (r) {
        if (tropTot(m, k, r) || (age < L.pique && r.p.y > hautA(r.t) && hypot(b.v.x, b.v.z) < RECUL.lente)) L.prochaine = 0; // (un piqué : le temps de voir qu'il passe par-dessus)
        else { decider(m, k, r, false, L.tard); L.fait = true; }
      }
    }
    if (k.g) return;
    if (main) deplacer(k, src, GARDIEN.v);
    else if (!L.fait && L.pred) versLaBalle(m, k, L.pred);
    return;
  }
  // la balle qu'un corps vient de détourner vers son but : elle repart autrement, il la relit
  const autre = pourUnAutre(m, k);
  if (b.garde == null && !autre && deviee(m, k, zb)) return;
  k.charge = null; k.recul = null;

  // une balle libre qui vient sur lui : il la cueille
  if (b.garde == null && b.possesseur == null && !autre && cueillir(m, k, zb)) return;
  if (!main && m.coin && m.coin.e !== k.e && b.garde == null && b.possesseur == null && sortirCentre(m, k, zb)) return;

  // la balle libre dans sa surface, s'il y arrive le premier : il sort
  const dBut = hypot(b.p.x, b.p.z - zb);
  const libreB = b.possesseur == null || (m.joueurs[b.possesseur] && hypot(m.joueurs[b.possesseur].p.x - b.p.x, m.joueurs[b.possesseur].p.z - b.p.z) > 1.6);
  // (bola-app#26, lot 2) sur l'angle : sur la bissectrice de l'angle balle-poteaux, à une profondeur qui grandit
  // quand la balle approche ; face à un porteur seul (aucun coéquipier entre lui et le but) à moins de 9 m, il sort
  // fermer l'angle (jusqu'à 3,2 m de sa ligne, jamais à moins de 1,5 m du porteur)
  const pa = b.possesseur != null ? m.joueurs[b.possesseur] : null, lu = pa ? null : centreLu(m, k, zb), vu = lu ?? b.p, dVu = lu ? hypot(lu.x, lu.z - zb) : dBut;
  let prof = profDe(dVu);
  let seul = false, dos = false;
  if (pa && pa.e !== k.e && dBut < 9 && b.p.y < 0.6) {
    seul = true;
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
    // (24/12) et rien entre ses mains et elle : à travers le dos d'un joueur qui la protège, il se couchait sur ses talons, le but vide derrière lui. Il
    // attend debout, à un pas, du côté où elle est ; dès qu'elle se montre, il y va
    const cache = cachee(k, pa, b), net = dk < SORTIE.loin + 0.3 && !cache;
    dos = cache && dBut < GENE.but && hypot(pa.p.x - k.p.x, pa.p.z - k.p.z) < GENE.loin;
    k.montre = net ? (k.montre ?? m.t) : null;
    if ((seul || dk < SORTIE.pres) && !k.g && dk < SORTIE.loin && dpb > 0.35 && net && m.t > k.montre + SORTIE.lit && m.t > (k.sortieT ?? -9) + SORTIE.encore) {
      k.sortieT = m.t;
      decider(m, k, { p: { x: b.p.x + b.v.x * 0.24, y: 0.12, z: b.p.z + b.v.z * 0.24 }, t: 0.24 }, true);
      m.ev('sortiePieds', { j: k.i });
      if (k.g) return;
    }
  }
  // (25/12) la balle est à l'un des siens, ou lui arrive, tout près du but : il la lui laisse
  const ami = pa ? (pa.e === k.e ? pa : null) : b.recepteur != null && b.recepteur !== k.i && m.joueurs[b.recepteur].e === k.e ? m.joueurs[b.recepteur] : null, laisse = ami && hypot(ami.p.x, ami.p.z - zb) < LAISSE.but;
  if (laisse) prof = Math.min(prof, LAISSE.prof);
  const { x: cxA, z: czA } = surAngle(vu.x, vu.z, zb, prof);
  let cx = laisse ? aCote(k, ami, cxA, czA) : cxA, cz = czA;
  // un dos entre lui et la balle, à un pas : il ne la quitte pas des yeux et le gêne
  if (dos) { const G = gener(m, k, pa, seul, zb); cx = G.x; cz = G.z; } else k.gene = null;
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
  if (main && !m.sortie?.[k.e]) { deplacer(k, src, src.sprint > 0.3 ? GARDIEN.course : GARDIEN.v); it.contenir = src.sprint <= 0.3; } else if (d > (hypot(k.v.x, k.v.z) > 0.3 ? 0.07 : 0.14) && !(k.saute && !vise)) {
    it.dx = dx / d; it.dz = dz / d;
    it.allure = clamp(d / 1.5, 0.2, 1); it.sprint = vise ? 0.3 : 0;
    it.contenir = !vise;
  }
  // il ramasse une balle lente à ses pieds (dans sa surface)
  if (b.garde == null && dBut < TERRAIN.surface && b.p.y < 1.7) {
    const vr = hypot(b.v.x - k.v.x, b.v.z - k.v.z);
    if (hypot(b.p.x - k.p.x, b.p.z - k.p.z) < 0.95 && vr < 7 && !autre && !(pa && pa.e === k.e && pa !== k) && !(b.dernier === k.i && m.t - b.dernierT < 0.6)) ramasser(m, k);
  }
}

/**
 * (25/12) Un corner en l'air pour un des leurs, tout près de son but : le temps de le lire (`lit` s), il glisse vers l'angle d'où elle sera reprise. Il
 * suivait la balle des pieds : au second poteau, la reprise partait et il était encore au milieu, un but sur deux. Au corner seulement : dans le jeu,
 * il arrivait avant tout le monde sur un centre sur quatre, et un centre repris ne marquait plus que 7 fois sur cent, au lieu de 28.
 */
const CENTRE_LU = { lit: 0.26, but: 9 };
function centreLu(m, k, zb) {
  const H = m.coin ? balleHaute(m) : null;
  return H && H.R.e !== k.e && m.t - m.balle.dernierT > CENTRE_LU.lit / (m.force[k.e] * k.k.reflexe) && hypot(H.x, H.z - zb) < CENTRE_LU.but ? H : null;
}

/**
 * (25/12) Un des siens a la balle à deux pas du but : il suivait l'angle comme face à un tireur, et venait lui marcher sur les pieds pendant qu'il
 * contrôlait. Il reste près de sa ligne (`prof`), à `d` m de lui au moins, du côté où il est déjà s'il y a la place avant le poteau (`large`).
 */
const LAISSE = { but: 5.5, prof: 0.9, d: 1.7, large: 1.2 };
/** Une passe pour un des siens, qui est sur sa route avant lui : même forte et vers le but, ce n'est pas une balle détournée, et il ne se baisse pas dessus. Elle l'a dépassé : elle est à lui. */
function pourUnAutre(m, k) {
  const b = m.balle, o = b.recepteur != null && b.recepteur !== k.i ? m.joueurs[b.recepteur] : null, v = hypot(b.v.x, b.v.z);
  if (!o || o.e !== k.e || o.absent || o.mode === 'sol' || v < 0.5 || b.p.y > 1.2) return false;
  const ux = b.v.x / v, uz = b.v.z / v, dx = o.p.x - b.p.x, dz = o.p.z - b.p.z, l = dx * ux + dz * uz;
  return l > 0 && Math.abs(dz * ux - dx * uz) < 0.9 && l < (k.p.x - b.p.x) * ux + (k.p.z - b.p.z) * uz + 0.3;
}
function aCote(k, o, x, z) {
  const dz = z - o.p.z, w = Math.sqrt(Math.max(0, LAISSE.d * LAISSE.d - dz * dz));
  if (Math.abs(x - o.p.x) >= w) return x;
  const c = k.p.x >= o.p.x ? 1 : -1, ici = clamp(o.p.x + c * w, -LAISSE.large, LAISSE.large), la = clamp(o.p.x - c * w, -LAISSE.large, LAISSE.large);
  return Math.abs(ici - o.p.x) > 0.75 * w || Math.abs(ici - o.p.x) >= Math.abs(la - o.p.x) ? ici : la;
}

/** La sortie dans les pieds : à combien de la balle (m) ; à combien même si un des siens est là ; le temps de voir qu'elle est à prendre, et entre deux sorties (s) ; la largeur d'un corps. */
const SORTIE = { loin: 1.7, pres: 1.4, lit: 0.1, encore: 2.2, corps: 0.27 };
/** Le porteur est entre lui et la balle : son dos, ses jambes la cachent. */
function cachee(k, p, b) {
  const dx = b.p.x - k.p.x, dz = b.p.z - k.p.z, L2 = dx * dx + dz * dz || 1, u = ((p.p.x - k.p.x) * dx + (p.p.z - k.p.z) * dz) / L2;
  return u > 0.05 && u < 1 && hypot(k.p.x + dx * u - p.p.x, k.p.z + dz * u - p.p.z) < SORTIE.corps;
}
/**
 * (24/12) Le porteur lui tourne le dos, à un pas, la balle de l'autre côté. Il attendait accroupi, sans rien faire. Il se colle à lui entre le but et la
 * balle, un appui à gauche, un appui à droite, le temps de voir ; et si personne ne vient l'aider, il le contourne par le côté où elle est (`va` s) :
 * elle se montre, il la prend (cachee) ; ou l'autre se retourne à temps du côté qu'il vient d'ouvrir.
 */
const GENE = { but: 5, sort: 3.2, loin: 1.9, pres: 0.95, pas: 0.24, rythme: 0.62, va: 1.05, tour: 0.55, large: 1.15 };
const lieuG = { x: 0, z: 0 };
function gener(m, k, p, seul, zb) {
  const b = m.balle, G = (k.gene ??= { t: m.t, c: 0 }), a = m.t - G.t, bx = -p.p.x, bz = zb - p.p.z, L = hypot(bx, bz) || 1, ux = bx / L, uz = bz / L;
  // (vu du porteur, vers le but ; le côté : celui de la balle, sinon celui où il penche déjà)
  const cote = (b.p.x - p.p.x) * -uz + (b.p.z - p.p.z) * ux;
  if (!G.c || Math.abs(cote) > 0.15) G.c = Math.sign(Math.abs(cote) > 0.04 ? cote : (k.p.x - p.p.x) * -uz + (k.p.z - p.p.z) * ux) || 1;
  const w = seul ? lisse((a - GENE.va) / GENE.tour) : 0, l = G.c * ((1 - w) * GENE.pas * sin((a * 2 * Math.PI) / GENE.rythme) + w * GENE.large), r = GENE.pres * (1 - 0.75 * w);
  lieuG.x = p.p.x + ux * r - uz * l; lieuG.z = p.p.z + uz * r + ux * l;
  // (jamais derrière sa ligne, ni plus haut que face à un joueur seul : un porteur qui s'éloigne ne l'emmène pas)
  const d = -Math.sign(zb); lieuG.z = zb + d * clamp((lieuG.z - zb) * d, BORD.de, GENE.sort);
  return lieuG;
}
/** Couché, personne ne reste debout dans son buste : l'autre s'écarte d'un pas (m/s au plus), de la hanche à la tête du gardien. */
const ECART = { r: 0.38, v: 2.4, de: -0.15, a: 0.85 };
function autourDeLui(m, k) {
  const P = corpsDe(k); if (P.y > 0.6 || (P.r < 0.8 && P.releve < 0)) return;
  const c = k.g.donnees?.parade?.c ?? 1, ax = cos(k.cap) * c, az = -sin(k.cap) * c; // (le long de son corps, vers la tête)
  for (const o of m.joueurs) {
    if (o === k || o.absent || o.mode === 'sol' || o.mode === 'releve' || (o.leve ?? 0) > 0) continue;
    const dx = o.p.x - k.p.x, dz = o.p.z - k.p.z, u = clamp(dx * ax + dz * az, ECART.de, ECART.a);
    let nx = dx - ax * u, nz = dz - az * u; const d = hypot(nx, nz);
    if (d >= ECART.r) continue;
    if (d < 1e-4) { nx = sin(k.cap); nz = cos(k.cap); } else { nx /= d; nz /= d; }
    const e = Math.min(ECART.v * PAS, ECART.r - d), vn = o.v.x * nx + o.v.z * nz;
    o.p.x += nx * e; o.p.z += nz * e;
    if (vn < 0) { o.v.x -= nx * vn; o.v.z -= nz * vn; }
  }
}

/** (23/12) Où il se tient quand le jeu est loin : jusqu'à tant de mètres plus haut, à partir de `loin` m de son but, sur `sur` m. */
const PLACE = { haut: 1.7, loin: 11, sur: 9 };
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** Un point du sol vu de lui : à combien sur sa gauche, à combien devant (m). */
const deCote = (k, x, z) => (x - k.p.x) * cos(k.cap) - (z - k.p.z) * sin(k.cap);
const devant = (k, x, z) => (x - k.p.x) * sin(k.cap) + (z - k.p.z) * cos(k.cap);

/**
 * (23/12) Un adversaire arme sa frappe : il se fixe, et fait le petit saut des gardiens. Il est en l'air quand le pied touche la balle, et
 * retombe sur ses deux appuis, prêt à pousser d'un côté ou de l'autre. Une feinte le fait sauter aussi. k.saute = { t : la frappe }.
 */
function veiller(m, k, tenu) {
  if (k.saute && m.t > k.saute.t + 0.25) k.saute = null;
  const p = m.balle.possesseur != null ? m.joueurs[m.balle.possesseur] : null, g = p && p.e !== k.e ? p.g : null;
  if (k.saute || k.g || !g || g.fait || !estFrappe(g.type) || g.impact == null) return;
  const reste = (g.impact - g.t) / Math.max(0.2, g.taux);
  if (reste <= 0 || reste >= LIT.saute || hypot(p.p.x, p.p.z - butDe(k.e)) >= 15) return;
  if (!g.vue && !tenu && barrer(m, k, p, reste)) return; // (tenu par un humain : c'est lui qui choisit)
  k.saute = { t: m.t + reste };
}
/**
 * (24/12) Seul face à lui, tout près : sur une frappe de trois mètres, il n'a pas le temps de voir où elle part (un dixième de seconde de vol). Il fait ce que
 * font les gardiens de cinq : à l'instant où l'autre arme, il s'étale devant lui, très bas, les bras et les jambes en croix. Pas à chaque fois (`part`) ;
 * une feinte de frappe l'y met aussi, et la route est libre ; par-dessus, le piqué. g.vue : il a choisi, pour cette frappe-là.
 */
const BARRAGE = { de: 0.75, a: 3.7, axe: 0.55, part: 0.45, tient: 0.26, genou: 0.54 };
function barrer(m, k, p, reste) {
  const b = m.balle, B = BARRAGE, d = hypot(b.p.x - k.p.x, b.p.z - k.p.z);
  p.g.vue = true;
  if (d < B.de || d > B.a || !estFrappe(p.g.donnees?.spec?.type)) return false; // (une passe, un centre : il reste debout)
  // (il est bien sur l'axe de la balle à son but : sinon il lui faut plonger)
  const zb = butDe(k.e), Lx = -b.p.x, Lz = zb - b.p.z, L = hypot(Lx, Lz) || 1, x = ((k.p.x - b.p.x) * Lz - (k.p.z - b.p.z) * Lx) / L;
  if (((k.p.x - b.p.x) * Lx + (k.p.z - b.p.z) * Lz) / L < 0.5) return false; // (l'autre l'a passé : il court, il ne s'étale pas dans son dos)
  if (Math.abs(x) > B.axe || m.rng.gardiens.u() > B.part * m.force[k.e]) return false;
  // le grand côté : la jambe tendue
  const S = surAngle(b.p.x, b.p.z, zb, Math.max(0.5, Math.abs(k.p.z - zb))), l = deCote(k, S.x, S.z);
  parer(m, k, 'croix', { l: Math.abs(l) > 0.02 ? l * 0.5 : 0.02, Y: 0.4, Z: 0.3, T: Math.max(0.1, reste) });
  k.g.donnees.barrage = true; m.ev('barrage', { j: k.i });
  return true;
}

/** Jusqu'où vont ses mains, en sautant, au bout de t s (m). */
const hautA = (t) => 1.42 + 2.6 * Math.min(0.32, t);
const RECUL = { lente: 12, loin: 0.35, v: 4, lacet: 9, haut: 1.95, devant: 0.3, moins: 0.3, saute: 0.24, prend: 0.55, reste: 0.5, court: 0.38, bas: 0.12 };
const rec = { x: 0, y: 0, z: 0, t: 0 };
/** Où il peut encore la prendre, une fois passée au-dessus de lui : là où elle retombe à hauteur de ses mains, au plus tard devant sa ligne. Faux : elle ne rentre pas. */
function retombe(m, k, zb) {
  const b = m.balle, s = Math.sign(zb), r = predire(b, (q) => (q.v.y < 0 && q.p.y < RECUL.haut) || (q.p.z - (zb - s * RECUL.devant)) * s >= 0, 2.2);
  if (!r) return false;
  rec.x = clamp(r.p.x, -BUT_DL + 0.1, BUT_DL - 0.1); rec.y = r.p.y; rec.z = r.p.z; rec.t = r.t;
  return true;
}
/**
 * (24/12) Un piqué passe au-dessus de lui. Il levait les bras sur place et la regardait entrer. Il se tourne de profil et court vers son but, les yeux sur
 * elle. Arrivé dessous, il la cueille ; à portée d'un saut, il se jette d'une main et la chasse, un peu plus d'une fois sur deux (`prend`), sinon elle
 * retombe derrière ses doigts (`court`, `bas`, m) ; trop loin (`loin`), il court et la voit entrer. Étalé devant le tireur, il a d'abord à se relever :
 * elle entre presque toujours. Il ne se jette pas à travers son filet : son bassin reste à `reste` m de la ligne.
 */
function parDessus(m, k, zb) {
  const b = m.balle, s = Math.sign(zb);
  if (b.v.z * s < 1 || hypot(b.v.x, b.v.z) > RECUL.lente) return false;
  // (elle passe au-dessus de ses mains, ou elle y est déjà passée)
  if ((k.p.z - b.p.z) * s < 0.2) { if (b.p.y < 1.2) return false; } else {
    const p = predire(b, (q) => (q.p.z - k.p.z) * s >= -0.1, 1.5);
    if (!p || p.p.y < hautA(p.t) || Math.abs(p.p.x - k.p.x) > 1.4) return false;
  }
  if (!passage(m, k) || !retombe(m, k, zb)) return false;
  if ((rec.z - k.p.z) * s < RECUL.moins) return false; // (elle retombe sur lui : il la prend d'où il est)
  const c = Math.sign(rec.x - k.p.x || b.v.x || 1);
  k.recul = { t0: b.tir.t0, c, prend: m.rng.gardiens.u() < RECUL.prend * m.force[k.e] }; k.charge = null; k.saute = null; if (k.lecture) k.lecture.fait = true;
  m.ev('recul', { j: k.i });
  return true;
}
function reculer(m, k, zb) {
  const it = k.int, s = Math.sign(zb);
  if (k.recul.fait || !retombe(m, k, zb)) return; // (il a sauté : il la suit des yeux)
  const dx = rec.x - k.p.x, dz = rec.z - k.p.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  // de profil : son but d'un côté, la balle qui lui passe devant les yeux de l'autre
  const c = k.recul.c * s, fx = -uz * c, fz = ux * c;
  it.contenir = true; it.lacet = RECUL.lacet; it.regard = { x: k.p.x + fx * 5, y: 1.6, z: k.p.z + fz * 5 };
  if (d > 0.25) { it.dx = ux; it.dz = uz; it.allure = 1; it.v = RECUL.v; }
  const l = deCote(k, rec.x, rec.z), L = Math.abs(l), dessous = L < 0.35, manque = dessous || k.recul.prend ? 0 : 1, T = Math.min(RECUL.saute, rec.t);
  if (rec.t > RECUL.saute + 0.02 && !(rec.t < 0.5 && L < 0.4)) return;
  if (rec.t > RECUL.saute + 0.02) { it.v = 0; it.allure = 0.2; return; }
  const Y = Math.min(rec.y, 1.5 + 0.35 * Math.min(1, T / 0.3)) - RECUL.bas * manque;
  if (d > portee(T, Y, 0) + RECUL.loin) return; // (il ne l'aura jamais : il court, il ne se jette pas dans le vide)
  k.recul.fait = true;
  parer(m, k, dessous ? 'haut' : 'plongeon', { l: dessous ? l : Math.sign(l) * Math.max(0.2, L - RECUL.court * manque), Y, Z: clamp(devant(k, rec.x, rec.z), -0.1, 0.5), T: Math.max(0.08, T), une: dessous ? null : 'O', borne: Math.max(0.1, Math.abs(zb - k.p.z) - RECUL.reste) });
  if (k.g.type === 'plongeon') { k.g.donnees.griffe = true; m.ev('plongeon', { j: k.i, nom: k.g.nom, err: k.g.donnees.err, tard: T < 0.2, x: rec.x, y: rec.y, t: rec.t, une: 'O' }); m.stats.plongeons++; } else m.ev('arret', { j: k.i, nom: NOMS.haut, geste: 'haut' });
}
/** La balle vient, il a encore le temps : ses pas le mènent en face d'elle. */
function versLaBalle(m, k, r) {
  const it = k.int, l = deCote(k, r.p.x, r.p.z), d = Math.abs(l);
  if (d < 0.06) return;
  it.dx = Math.sign(l) * cos(k.cap); it.dz = -Math.sign(l) * sin(k.cap); it.allure = clamp(d / 0.6, 0.35, 1);
}
/** Au sol, une autre frappe : il tend vers elle le bras qu'il peut. */
function tendreLeBras(m, k, D) {
  const t = m.balle.tir;
  if (t.t0 === D.vu || m.t - t.t0 < 0.16) return;
  D.vu = t.t0;
  const r = passage(m, k);
  if (r && r.t > 0.03) recaler(D, k.g.t, deCote(k, r.p.x, r.p.z) * D.c + corpsDe(k).x, r.p.y, r.t);
}
/** Une balle lente près de ses pieds : il se baisse et la prend. */
function ramasser(m, k) {
  const b = m.balle, T = 0.24; balleApres(b, T, t2);
  parer(m, k, 'ramasse', { l: deCote(k, t2.x, t2.z), Y: Math.max(R, hauteurApres(b, T)), Z: devant(k, t2.x, t2.z), T });
}

/** Jusqu'où il s'écarte de l'axe du but (m) : son poteau sur sa ligne, un peu dehors quand il est sorti ; et ce qu'il garde devant sa ligne. */
const BORD = { ligne: 0.25, sorti: 0.45, de: 0.5, sur: 0.8 };
const bordDe = (prof) => BUT_DL - BORD.ligne + BORD.sorti * lisse((prof - BORD.de) / BORD.sur);
/**
 * Le point sur la bissectrice de l'angle balle-poteaux, à la profondeur prof de la ligne de but zb (vers le terrain). La balle sur le côté, il reste sur
 * elle et sort moins (24/12 : il gardait sa profondeur sans dépasser son poteau ; un porteur seul à 45° et 7 m le trouvait devant le second poteau,
 * et tout le premier était ouvert). La balle derrière la ligne ou presque sur elle : le poteau le plus proche, devant la ligne.
 */
export function surAngle(bx, bz, zb, prof) {
  const dedans = -Math.sign(zb), bas = Math.min(prof, BORD.de);
  const u1x = -BUT_DL - bx, u1z = zb - bz, u2x = BUT_DL - bx, u2z = zb - bz;
  const l1 = hypot(u1x, u1z) || 1, l2 = hypot(u2x, u2z) || 1;
  const vx = u1x / l1 + u2x / l2, vz = u1z / l1 + u2z / l2;
  // (la bissectrice doit aller vers le but : sinon, la balle est sur la ligne ou derrière)
  const mene = vz * -dedans >= 0.15, enX = (p) => bx + (vx * (zb + dedans * p - bz)) / vz, tient = (p) => (bz - zb - dedans * p) * dedans >= 0.3 && Math.abs(enX(p)) <= bordDe(p);
  if (mene && tient(prof)) return { x: enX(prof), z: zb + dedans * prof };
  if (!mene || !tient(bas)) return { x: clamp(bx, -bordDe(bas), bordDe(bas)), z: zb + dedans * bas };
  let a = bas, c = prof;
  for (let i = 0; i < 9; i++) { const p = (a + c) / 2; if (tient(p)) a = p; else c = p; }
  return { x: enX(a), z: zb + dedans * a };
}

/** De combien il est devant sa ligne, la balle à d du milieu de son but (m) : elle approche, il sort ; (23/12) le jeu est loin, il monte avec les siens. */
const profDe = (d) => clamp(0.7 + (1 - clamp(d / 15, 0, 1)) * 0.9, 0.7, 1.6) + PLACE.haut * lisse((d - PLACE.loin) / PLACE.sur);
/** (25/12) Sa place, la balle arrêtée en (x, z) : là où il l'attendrait (monde.js, installer). */
export function placeGardien(k, x, z, out) { const zb = butDe(k.e), S = surAngle(x, z, zb, profDe(hypot(x, z - zb))); out.x = S.x; out.z = S.z; }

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

/**
 * Il n'est jamais parfait : sur un tir fort et bien placé, il part à l'heure, du bon côté, les bras tendus, et la balle passe au bout de ses gants (decider). Moins de près, où il se jette sans lire ; de moins en moins au-delà de 16 m, où il a le temps.
 */
function enRetard(m, k) {
  const b = m.balle, L = LECTURE, v = hypot(b.v.x, b.v.z) / 20, d = hypot(b.p.x - k.p.x, b.p.z - k.p.z);
  const loin = clamp(0.4 + (0.6 * (d - L.pres)) / (L.plein - L.pres), 0.4, 1) * clamp((L.loin - d) / (L.loin - L.corrige), 0.2, 1);
  return Math.min(L.max, (Math.abs(m.rng.gardiens.normal()) * L.tard * v * v * loin) / (m.force[k.e] * k.k.reflexe));
}

/**
 * (24/12) Une balle libre file dans son but sans être une frappe : un tir contré (sim/contre.js), une passe déviée. Il la relit depuis ce dernier
 * contact : un temps de réaction, comme sur une frappe, et il part vers le nouveau chemin. Sans cela il la regardait passer, les bras devant
 * lui, dès qu'elle était à plus de 75 cm de lui. À bout portant (moins de 0,12 s), personne n'a le temps. Vrai s'il s'en occupe.
 */
function deviee(m, k, zb) {
  const b = m.balle, vers = b.v.z * Math.sign(zb);
  if (k.g || b.possesseur != null || b.tir || b.dernier === k.i || vers < 5 || (zb - b.p.z) * Math.sign(zb) > vers * 1.2) return false;
  const r = passage(m, k), age = m.t - b.dernierT;
  if (!r) return false;
  if (!k.devie || k.devie.t0 !== b.dernierT) k.devie = { t0: b.dernierT, reaction: Math.min(m.rng.gardiens.entre(0.2, 0.28) / (m.force[k.e] * k.k.reflexe), Math.max(0.12, r.t + age - 0.12)), tard: enRetard(m, k) };
  const D = k.devie, l = deCote(k, r.p.x, r.p.z);
  if (age >= D.reaction - LIT.cote && !k.charge && Math.abs(l) > 0.2) k.charge = { c: l > 0 ? 1 : -1, t: m.t };
  if (age < D.reaction) return true;
  if (tropTot(m, k, r)) versLaBalle(m, k, r); else decider(m, k, r, false, D.tard);
  return true;
}

/** Où la balle frappée passera devant lui (ou sur la ligne, si elle y est d'abord), et quand : si elle est cadrée ou presque. */
function passage(m, k) {
  const b = m.balle, zb = butDe(k.e), s = Math.sign(zb);
  const r = predire(b, (q) => (q.p.z - zb) * s >= 0 || (q.v.z * s <= 0 && Math.abs(q.p.z - zb) > 1), 2.2);
  if (!r || (r.p.z - zb) * s < 0 || Math.abs(r.p.x) > BUT_DL + 0.15 || r.p.y > BUT_H + 0.15) return null;
  // (déjà passée : ce qu'il en reste, sur la ligne)
  if (devant(k, b.p.x, b.p.z) <= LIT.devant) return r;
  return predire(b, (q) => devant(k, q.p.x, q.p.z) <= LIT.devant || (q.p.z - zb) * s >= 0, r.t + PAS) ?? r;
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
  if (frappee ? bon && tropTot(m, k, r) : A.t < P.attend) {
    A.t += PAS;
    it.dx = A.cote; it.allure = A.cote ? P.pousse / C.vTrot : 0; it.contenir = true;
    return true;
  }
  k.appel = null;
  decider(m, k, bon ? r : { p: { x: k.p.x + A.cote * P.x, y: P.y, z: k.p.z + 0.3 * cos(k.cap) }, t: P.t }, !A.cote);
  if (!k.g) return false;
  if (bon) { if (k.lecture) k.lecture.fait = true; } else k.g.donnees.devine = A.cote || 2;
  m.ev('plongeMain', { j: k.i, cote: A.cote, tir: frappee });
  return true;
}
/** Il est parti avant le tir : du bon côté, ses mains vont à la hauteur de la balle et son plongeon se cale sur elle ; sinon il est battu. */
function devancer(m, k) {
  const g = k.g, D = g.donnees, P = D.parade, t = m.balle.tir;
  if (!P || !t || t.e === k.e || t.t0 === D.vu || m.t - t.t0 < 0.04) return;
  D.vu = t.t0;
  const r = passage(m, k);
  if (!r || r.t < 0.03 || (r.p.x - k.p.x) * (D.devine === 2 ? 0 : D.devine) < -0.1) return; // (de l'autre côté : il est parti, il ne revient pas)
  recaler(P, g.t, deCote(k, r.p.x, r.p.z) * P.c + corpsDe(k).x, r.p.y, r.t);
  D.tVise = P.tVise;
}

/** Les clips qui disent le nom d'une parade (les sons, les statistiques) ; pour le plongeon, celui du relevé. */
const NOMS = { face: 'k_catch_std', haut: 'k_high', ramasse: 'k_scoop', fente: 'k_block', pied: 'k_block', croix: 'k_block' };
/** Il lance la parade `nom` vers la balle, en (l à sa gauche, Y, Z devant lui) dans T s. */
function parer(m, k, nom, { l, Y, Z, T, une = null, couche = false, type = null, borne }) {
  const c = l >= 0 ? 1 : -1, s = sin(k.cap), co = cos(k.cap), q = k.charge?.c === c ? Math.min(1, (m.t - k.charge.t) / 0.12) : 0;
  const D = preparer(nom, { cap: k.cap, c, L: Math.abs(l), Y, Z: Math.max(-0.1, Z), T, q, v: (k.v.x * co - k.v.z * s) * c, f: k.v.x * s + k.v.z * co, une, couche, borne });
  const clip = nom === 'plongeon' ? (c > 0 ? 'k_low_l' : 'k_low_r') : NOMS[nom];
  const g = lancerGeste(k, clip, { type: type ?? (nom === 'plongeon' ? 'plongeon' : 'arret'), fin: D.fin, donnees: { parade: D, tVise: D.T, err: D.manque, t0: m.t } });
  k.charge = null; k.saute = null;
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
  const nom = r.p.y < 0.6 ? 'ramasse' : r.p.y < 1.5 ? 'face' : 'haut';
  if (r.t > (nom === 'haut' ? 0.36 : 0.3)) return false; // (pas encore : il finit de se placer)
  parer(m, k, nom, { l: deCote(k, r.p.x, r.p.z), Y: r.p.y, Z: devant(k, r.p.x, r.p.z), T: r.t });
  m.ev('cueille', { j: k.i, nom: NOMS[nom] });
  return true;
}

/** Il sort sur un centre : il lui faut tant de temps pour se lancer (s), et il part tant de fois plus vite que ce qu'il faudrait (il arrive avant elle). */
const SORT = { lance: 0.55, avance: 1.3 };
/**
 * (23/12) Le centre d'un corner est en l'air : une fois sur deux, il lit sa course et sort le prendre au-dessus des têtes (cueillir), au premier
 * point qu'il atteint avant les attaquants, à quatre mètres de sa ligne au plus ; sinon il reste dans son but. Un centre lobé passe au-dessus
 * de lui, un centre tendu au premier poteau arrive trop vite. Vrai s'il y va.
 */
function sortirCentre(m, k, zb) {
  const K = m.coin, b = m.balle, it = k.int;
  if (K.sortie === undefined) {
    K.sortie = null; K.lu = m.t + 0.16;
    // (25/12 : la vraie course de la balle, et le temps qu'il lui faut pour se lancer. Il la croyait au sol au moment où elle part, et la voyait tomber deux
    // mètres plus court : il sortait pour des balles qui passaient derrière lui, le but vide)
    if (m.rng.gardiens.u() < 0.55 * m.force[k.e]) predire(b, (q, t) => {
      const { x, y, z } = q.p;
      if (t < 0.36 || y > 2.2 || y < 1.15 || Math.abs(z - zb) > 4 || Math.abs(z - zb) < 0.4) return false;
      if (SORT.lance + Math.max(0, hypot(x - k.p.x, z - k.p.z) - 0.4) / 4.6 > t) return false;
      if (m.joueurs.some((o) => !o.absent && o.e === K.e && hypot(o.p.x + 0.4 * t * o.v.x - x, o.p.z + 0.4 * t * o.v.z - z) < 0.7)) return false;
      K.sortie = { x, z, t: m.t + t }; m.ev('sortieCentre', { j: k.i });
      return true;
    }, 1.5);
  }
  const S = K.sortie;
  if (!S || m.t < K.lu || m.t > S.t + 0.1) return false;
  const dx = S.x - k.p.x, dz = S.z - k.p.z, d = hypot(dx, dz), v = (SORT.avance * d) / Math.max(0.12, S.t - m.t - 0.12);
  it.regard = b.p; it.contenir = d < 0.8;
  if (d > 0.12) { it.dx = dx / d; it.dz = dz / d; it.allure = clamp(v / C.vTrot, 0.3, 1); it.sprint = clamp((v - C.vTrot) / (C.vSprint - C.vTrot), 0, 0.6); }
  return true;
}

/**
 * (23/12) Il a plus de temps qu'il ne lui en faut : il fait encore un pas vers elle, et part au dernier moment. Parti trop tôt, ses mains
 * attendaient la balle en l'air.
 */
function tropTot(m, k, r) {
  const L = Math.abs(deCote(k, r.p.x, r.p.z));
  if (L < 0.75) return r.t > LIT.debout;
  let T = 0.16; while (T < LIT.plonge && portee(T, r.p.y, 0.8) < L + 0.05) T += 0.02;
  return r.t > T + 0.05;
}

/**
 * Le choix de la parade, vers le point r = { t, p } : d'après ce qui l'en sépare de côté, sa hauteur, et le temps qu'il a.
 * dedans : il va au sol sur la balle, dans les pieds de l'autre.
 */
function decider(m, k, r, dedans = false, tard = 0) {
  const l = deCote(k, r.p.x, r.p.z), L = Math.abs(l), Y = r.p.y, T = Math.max(0.06, r.t), Z = devant(k, r.p.x, r.p.z), b = m.balle;
  const q = k.charge ? 0.7 : 0, pres = T < 0.2 && b.tir && (k.lecture?.de ?? 9) < 5;
  let nom, une = null;
  if (dedans) nom = 'plongeon';
  else if (pres && L < 0.6 && Y < 1.25) nom = 'croix'; // (24/12 : 0,7 avant ; à cette distance-là, la balle passait entre son bras et sa jambe)
  else if (L < (Y > 0.6 && Y < 1.5 ? 0.24 + 1.1 * T : 0.18 + 0.7 * T)) nom = Y < 0.6 ? 'ramasse' : Y < 1.5 ? 'face' : 'haut'; // (le temps d'un pas : il se met devant)
  else if (L < 0.8 && Y < 0.4 && T < 0.15) nom = 'pied';
  else if (L < 0.55 && Y > 0.3 && Y < 0.8 && T < 0.2) nom = 'fente';
  else nom = 'plongeon';
  // loin de lui : une seule main, celle du dessus pour une balle haute, celle du dessous au ras du sol
  if (nom === 'plongeon' && !dedans && deuxMains(T, Y, q) < L) une = Y > 0.8 ? 'O' : 'S';
  // (elle est déjà sur lui, trop loin de lui : il amorce son geste, elle passe)
  // (24/12) ou elle l'a déjà passé, tirée de trois mètres : une jambe part du côté où elle a filé, et c'est tout. Il plongeait derrière elle
  const passee = !dedans && b.tir && r.t < 0.25 && devant(k, b.p.x, b.p.z) < 0, battu = passee || (T < 0.09 && r.t < 0.03 && L > 0.6 && !dedans);
  // ce qui lui manque : un peu de temps, et surtout la dernière longueur de bras, dans l'axe où il se tend (jamais les bras pliés : une balle
  // près de lui, il l'a)
  const e = tard * lisse((L - LECTURE.sur) / LECTURE.large), da = Math.max(0.3, hypot(L, Y - 0.75)), f = Math.max(Math.min(1, 0.72 / da), 1 - (e * LECTURE.court) / da);
  parer(m, k, battu ? 'fente' : nom, { l: passee ? Math.sign(deCote(k, b.p.x, b.p.z) || 1) * 0.7 : l * f, Y: 0.75 + (Y - 0.75) * f, Z, T: T + e * LECTURE.lent, une, couche: dedans, type: battu ? 'battu' : null });
  if (battu) { m.ev('battu', { j: k.i }); return; }
  if (nom !== 'plongeon') { m.ev('arret', { j: k.i, nom: NOMS[nom], geste: nom }); return; }
  m.ev('plongeon', { j: k.i, nom: k.g.nom, err: k.g.donnees.err, tard: T < 0.2, x: r.p.x, y: Y, t: r.t, une });
  m.stats.plongeons++;
}

/** Le gardien pendant une parade : son bassin suit le chemin qu'elle lui trace (gardien-parades.js), au centimètre, départ et relevé compris. */
export function pasCorpsGardien(k, dt, m) {
  const g = k.g;
  if (!g || (g.type !== 'plongeon' && g.type !== 'arret' && g.type !== 'battu')) return false;
  const D = g.donnees?.parade;
  if (D) {
    corpsParade(D, g.t, corps); const x0 = corps.x, z0 = corps.z;
    g.age += dt; g.t += dt * g.taux; corpsParade(D, g.t, corps);
    const l = (corps.x - x0) * D.c, d = corps.z - z0, s = sin(k.cap), c = cos(k.cap);
    k.v.x = (l * c + d * s) / dt; k.v.z = (d * c - l * s) / dt;
  } else { g.age += dt; g.t += dt * g.taux; const s = hypot(k.v.x, k.v.z), f = s > 0 ? Math.max(0, s - C.freinPlante * dt) / s : 0; k.v.x *= f; k.v.z *= f; }
  k.p.x += k.v.x * dt; k.p.z += k.v.z * dt;
  if (g.type === 'plongeon') autourDeLui(m, k);
  if (g.t >= g.fin) finirGeste(k);
  return true;
}

/** Ses segments : de quel point à quel point de son corps, et leur rayon (m). */
const CHAIR = [['hanches', 'epaule', 0.17], ['epaule', 'tete', 0.12], ['epaule', 'mS', 0.06], ['epaule', 'mO', 0.06], ['hanches', 'pS', 0.09], ['hanches', 'pO', 0.09]];
const hanches = V(), qA = V(), qB = V(), qG = V();
/** Le point du corps le plus près de (x, y, z), dans out, et à combien elle est de sa peau (m ; négatif : dedans). */
function surCorps(k, x, y, z, out) {
  const o = corpsDe(k); hanches.y = o.y;
  let d = Infinity;
  for (const [a, b, r] of CHAIR) {
    auMonde(k, a === 'hanches' ? hanches : o[a], qA); auMonde(k, o[b], qB);
    const ex = qB.x - qA.x, ey = qB.y - qA.y, ez = qB.z - qA.z, E2 = ex * ex + ey * ey + ez * ez;
    const w = E2 > 1e-9 ? clamp(((x - qA.x) * ex + (y - qA.y) * ey + (z - qA.z) * ez) / E2, 0, 1) : 0, px = qA.x + ex * w, py = qA.y + ey * w, pz = qA.z + ez * w;
    const e = hypot(x - px, y - py, z - pz) - r;
    if (e < d) { d = e; out.x = px; out.y = py; out.z = pz; }
  }
  return d;
}
/** Ses gants : les deux ensemble autour du point visé, et chacun pour soi. Le plus près du segment p0 → p dans out (u : où sur le segment), et à combien il en est (moins son rayon). */
const GANTS = [['m', 0.14], ['mS', 0.1], ['mO', 0.1]];
function surGants(k, p0, sx, sy, sz, L2, out) {
  const o = corpsDe(k), D = k.g?.donnees?.parade, joints = !!D?.une || hypot(o.mS.x - o.mO.x, o.mS.y - o.mO.y, o.mS.z - o.mO.z) < 0.34;
  let best = Infinity;
  for (const [nom, r] of GANTS) {
    if (nom === 'm' && !joints) continue;
    auPoteau(k, auMonde(k, o[nom], qG));
    const u = L2 > 1e-9 ? clamp(((qG.x - p0.x) * sx + (qG.y - p0.y) * sy + (qG.z - p0.z) * sz) / L2, 0, 1) : 1;
    const e = hypot(p0.x + sx * u - qG.x, p0.y + sy * u - qG.y, p0.z + sz * u - qG.z) - r;
    if (e < best - 1e-9) { best = e; out.x = qG.x; out.y = qG.y; out.z = qG.z; out.u = u; out.r = r; out.deux = nom === 'm' && !D?.une; }
  }
  return best;
}
/** Jusqu'à quelle vitesse il bloque la balle dans ses gants (m/s), selon la parade. */
const BLOQUE = { face: 18.5, haut: 17, ramasse: 18.5, fente: 15, plongeon: 15.5, pied: 6, croix: 6, une: 8, rien: 11 };

const gant = { x: 0, y: 0, z: 0, u: 0, r: 0, deux: false };
/** Le contact du ballon avec les gants et le corps du gardien, tels qu'ils sont à cet instant, sur le segment du pas. */
export function contactGardien(m, k, p0) {
  const b = m.balle;
  if (b.garde != null || k.mode === 'sol') return false;
  if (b.dernier === k.i && m.t - b.dernierT < 0.4) return false;
  if (hypot(b.p.x - k.p.x, b.p.z - k.p.z) > 2.8) return false;
  // les gardiens ne jouent qu'avec les mains dans leur surface
  if (hypot(b.p.x, b.p.z - butDe(k.e)) > TERRAIN.surface + 0.5) return false;
  const sx = b.p.x - p0.x, sy = b.p.y - p0.y, sz = b.p.z - p0.z, L2 = sx * sx + sy * sy + sz * sz, vl = hypot(b.v.x, b.v.y, b.v.z);
  const D = k.g?.donnees?.parade ?? null, vr = hypot(b.v.x - k.v.x, b.v.y, b.v.z - k.v.z);
  // (battu : ses mains partent trop tard, elles ne comptent pas ; seul le corps peut encore la contrer)
  const h = gant, dg = surGants(k, p0, sx, sy, sz, L2, h), RM = h.r, rr = RM + R;
  let mains = k.g?.type !== 'battu' && dg <= R, u = 1, dejaDedans = false;
  if (mains) {
    // le point d'entrée dans le gant (et non le point le plus proche, qui peut être déjà derrière) ; dejaDedans : les gants sont venus à elle
    const fx = p0.x - h.x, fy = p0.y - h.y, fz = p0.z - h.z, bq = 2 * (fx * sx + fy * sy + fz * sz), c = fx * fx + fy * fy + fz * fz - rr * rr, disc = bq * bq - 4 * L2 * c;
    dejaDedans = c <= 0; u = dejaDedans || L2 < 1e-9 ? 0 : disc > 0 ? clamp((-bq - Math.sqrt(disc)) / (2 * L2), 0, 1) : h.u;
  }
  // son corps, tous les cinq centimètres du chemin de la balle : ce qu'elle touche d'abord
  let corpsTouche = false;
  for (let i = 1, n = Math.max(1, Math.ceil(Math.sqrt(L2) / 0.05)); i <= n && (!mains || i / n < u); i++) {
    if (surCorps(k, p0.x + (sx * i) / n, p0.y + (sy * i) / n, p0.z + (sz * i) / n, t4) < R) { corpsTouche = true; mains = false; u = i / n; break; }
  }
  // une prise debout : une balle pas trop forte à portée de ses gants est à lui, ses mains y vont, le corps est derrière
  const prise = k.g?.type === 'arret' && D && D.nom !== 'croix' && D.nom !== 'pied' && k.g.t > 0.45 * D.T && vr < 13 && dg < 0.24;
  if (!mains && !corpsTouche && !prise) return false;
  const cx = p0.x + sx * u, cy = p0.y + sy * u, cz = p0.z + sz * u;
  if (vr < 4 && !mains && !prise) {
    // une balle lente contre ses jambes : elle meurt là, il se baisse et la prend
    if (b.p.y > 1.6) return false;
    b.v.x = k.v.x + (b.v.x - k.v.x) * 0.2; b.v.z = k.v.z + (b.v.z - k.v.z) * 0.2; b.p.x = p0.x; b.p.z = p0.z;
    if (!k.g) ramasser(m, k);
    return false;
  }
  // la distance de sa trajectoire au centre du gant : dans la paume, ou du bout des doigts
  let dl = dg + RM;
  if (vl > 1e-6) {
    const ux = b.v.x / vl, uy = b.v.y / vl, uz = b.v.z / vl, qx = h.x - p0.x, qy = h.y - p0.y, qz = h.z - p0.z;
    dl = hypot(qy * uz - qz * uy, qz * ux - qx * uz, qx * uy - qy * ux);
  }
  // (22/12) une balle haute et douce (un centre, une cloche) se prend aussi au-dessus de la tête ; molle, elle ne s'échappe pas
  const une = !h.deux, griffe = une && !!k.g?.donnees?.griffe, lim = griffe ? 0 : une && D ? BLOQUE.une : BLOQUE[D?.nom ?? 'rien'];
  if (prise || (mains && ((dl < 0.12 + R * 0.5 && vr < lim && cy < (vr < 13 ? 2.3 : 1.75)) || vr < (griffe ? 0 : une ? 6 : 9)))) { capter(m, k); return true; }
  // la balle est ramenée au point de contact du segment (elle ne traverse ni les gants ni le corps)
  b.p.x = cx; b.p.y = Math.max(R, cy); b.p.z = cz;
  // (23/12) du bout des doigts, mais elle va droit sur son buste, derrière ses gants : c'est lui qui l'arrête (elle lui passait au travers)
  let doigts = mains && dl > RM + R * 0.4;
  if (doigts) for (let a = 0.1; a < 0.55 && doigts; a += 0.09) if (surCorps(k, cx + (b.v.x / vl) * a, cy + (b.v.y / vl) * a, cz + (b.v.z / vl) * a, t4) < 0.03) { doigts = false; mains = false; }
  const rng = m.rng.gardiens, dedans = dedansDe(k.e);
  if (mains && (doigts || une) && detourner(k, b, cx, cy, cz, D?.nom !== 'plongeon' ? 0 : doigts && rng.u() > 0.55 ? 2 : 1, rng)) m.ev('parade', { j: k.i, doigts: true });
  else {
    // repoussée : la normale du gant ou du point touché de son corps, vers l'extérieur du but
    const P = mains ? h : t4, e = 0.35 + 0.15 * rng.u();
    let nx = cx - P.x, ny = cy - P.y, nz = cz - P.z; const nl = hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    let vn = b.v.x * nx + b.v.y * ny + b.v.z * nz;
    // (un contact de côté, ou un gant venu sur elle : elle est arrêtée de face)
    if ((mains && dejaDedans) || vn > -0.3 * vl) { const w = vl || 1; nx = -b.v.x / w; ny = -b.v.y / w; nz = -b.v.z / w; vn = -vl; }
    b.v.x -= (1 + e) * vn * nx; b.v.y -= (1 + e) * vn * ny; b.v.z -= (1 + e) * vn * nz;
    b.v.x += Math.sign(cx || 1) * 2.2; b.v.z += dedans * 1.5; b.v.y = Math.max(b.v.y, 1 + rng.u() * 1.5);
    m.ev('parade', { j: k.i, doigts: false });
  }
  b.w.x *= 0.5; b.w.y *= 0.5; b.w.z *= 0.5;
  b.dernier = k.i; b.dernierT = m.t; b.possesseur = null; b.tir = null; b.recepteur = null;
  m.stats.arrets++;
  return true;
}
/**
 * (23/12) D'une main, ou du bout des doigts : il la sort du cadre, par-dessus la barre si elle est haute, sinon à côté du poteau. effleure (2) :
 * à peine touchée, elle dévie de 5 à 20° et ne perd presque rien ; elle peut encore entrer (1 : seulement s'il ne peut pas mieux ; 0 : jamais). Faux : à repousser.
 */
function detourner(k, b, cx, cy, cz, effleure, rng) {
  const zb = butDe(k.e), vg = b.v.z * Math.sign(zb), dist = Math.max(0.12, Math.abs(zb - cz));
  if (vg < 2) return false;
  if (effleure < 2) {
    const tz = dist / (vg * 0.72), cote = Math.sign(Math.abs(cx) > 0.3 ? cx : cx - k.p.x || 1);
    const vy = (BUT_H + 0.4 - cy) / tz + 4.9 * tz, vx = (BUT_DL + 0.45 - Math.abs(cx)) / tz;
    if (cy > 1.3 && vy < 8) { b.v.z *= 0.72; b.v.x *= 0.7; b.v.y = Math.max(vy, 1.5); return true; }
    if (vx < 11) { b.v.z *= 0.72; b.v.x = cote * Math.max(vx, 2.5, Math.abs(b.v.x) * 0.6); b.v.y = Math.max(0.6, b.v.y * 0.6) + 0.8 * rng.u(); return true; }
    if (!effleure) return false; // (debout, trop près de sa ligne pour la sortir : il la repousse devant lui)
  }
  const dev = (5 + 15 * rng.u()) * (Math.PI / 180) * Math.sign(cx - k.p.x || 1) * Math.sign(zb), c = cos(dev), s = sin(dev), x = b.v.x * c + b.v.z * s;
  b.v.z = (b.v.z * c - b.v.x * s) * 0.85; b.v.x = x * 0.85; b.v.y = b.v.y * 0.85 + 0.6;
  return true;
}

/** La balle est à lui : ses mains se referment dessus et la ramènent contre lui (gardien-parades.js, garder). */
function capter(m, k) {
  const b = m.balle, tir = !!b.tir;
  b.garde = k.i; b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
  b.possesseur = null; b.tir = null; b.recepteur = null; b.dernier = k.i; b.dernierT = m.t;
  if (!k.g) parer(m, k, b.p.y < 0.6 ? 'ramasse' : b.p.y < 1.5 ? 'face' : 'haut', { l: deCote(k, b.p.x, b.p.z), Y: b.p.y, Z: devant(k, b.p.x, b.p.z), T: 0.1 });
  const D = k.g?.donnees?.parade;
  if (D) { garder(D, k.g.t); k.g.fin = D.fin; }
  k.attente = m.rng.gardiens.entre(0.6, 1.3);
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
const RELANCES = { k_throw: { depart: 1.47, depuis: 0.42, taux: 1.55, fin: 2.1 }, k_kick: { depart: 2.08, depuis: 0.75, taux: 1.6, apres: 1.1, fin: 2.75 } };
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
 * descendent à une balle au sol) : la balle ne saute jamais. (25/12) Ses gants butent contre le poteau ; s'il s'en écarte, ils reviennent à leur place, à
 * trois mètres par seconde au plus ; passés devant, ils sont libres, même s'il recule ensuite sur sa ligne. k.tenue : { cle, x, y, z (l'écart,
 * repère du joueur), t, libre (passés devant), bute (ce que le poteau leur retire, m) }.
 */
export function tenirBalle(m) {
  const b = m.balle;
  if (b.garde == null) return;
  const k = m.joueurs[b.garde], g = k.g;
  const cle = g?.type === 'relance' && TRAJETS[g.nom] ? g.nom : g?.donnees?.parade ? 'mains' : 'poitrine';
  const T = (k.tenue ??= { cle: null, x: 0, y: 0, z: 0, t: 0 });
  if (cle === 'poitrine') { t1.x = POITRINE.x; t1.y = POITRINE.y; t1.z = POITRINE.z; } else if (cle === 'mains') {
    auMonde(k, corpsDe(k).m, t3);
    const bute = buteAuPoteau(k, t3), x = t3.x;
    if (T.cle !== cle) { T.libre = Math.abs(b.p.x) > ENTRE; T.bute = 0; }
    if (Math.abs(x) <= ENTRE) T.libre = false; else if (!bute) T.libre = true;
    T.bute = bute && !T.libre ? (x > 0 ? ENTRE : -ENTRE) - x : Math.sign(T.bute) * Math.max(0, Math.abs(T.bute) - 3 * PAS);
    versLocal(k, x + T.bute, t3.z, t1); t1.y = t3.y;
  } else surTrajet(TRAJETS[cle], g.t, t1);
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
  // (au pied, le ballon s'écrase sur le cou-de-pied : lâché des mains, ballon.js ne voit pas ce choc tout seul)
  // et le pied, freiné par lui, le suit au lieu de le traverser
  if (pied) { const V = hypot(b.v.x, b.v.y, b.v.z); ecraser(b, b.v.x / V, b.v.y / V, b.v.z / V, V, m.t); g.taux = RELANCES.k_kick.apres; }
  m.stats.passes++;
  m.ev('relance', { j: k.i, pied });
}

export { LB };
