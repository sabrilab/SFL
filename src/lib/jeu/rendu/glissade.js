// Le tacle glissé et ses deux relevés, à l'écran (22/12, Sabri : « le tacle, c'est juste il se couche […] que ça ressemble plus à
// des tacles »). Aucun clip : la fiche (sim/tacles.js, GLISSE) écrit le bassin, le dos, la tête, les chevilles, les genoux et les
// bras, vus du corps qui glisse ; ici, elle se pose sur le squelette (rendu/pose.js), à la taille du joueur, à gauche comme à droite.
//
//   · Assis sur une hanche : la jambe O repliée dessous, la jambe S tendue qui balaie, le buste en arrière, une main sur l'herbe.
//   · Le relevé : un pied planté ne bouge plus dans le monde ; le corps, porté par ce qu'il lui reste d'élan, passe par-dessus. Le
//     pied roule sur l'avant ou sur le talon, la main d'appui reste là où elle s'est posée jusqu'à ce qu'elle quitte l'herbe.
//   · La jambe tendue est celle que la simulation promène (chevilleS, sim/tacles.js) : au contact, le soulier est à quelques
//     centimètres du ballon au plus, rien à corriger ici.
//   · (26/12) Le genou de la jambe O se couche en tournant, à son cap (coucher) : il sautait de 50 cm en une image à chaque tacle glissé.
import * as THREE from 'three';
import { courbe } from '../sim/figures.js';
import { poseNeuve } from './pose.js';

const DEG = Math.PI / 180, clamp = THREE.MathUtils.clamp;
const lisse = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const JAMBE = 0.784;    // m : de la hanche à la cheville, le corps pour lequel la fiche est écrite
const PAUME = 0.05;     // m : le poignet au-dessus de l'herbe, la main posée
const GENOU = 0.05;     // m : le milieu du genou au-dessus de l'herbe, le genou posé
const RESTE = 0.12;     // s : ce qu'un appui a gardé d'écart avec la fiche s'efface en l'air
const ROLES = ['S', 'O'];

/** pose : creerPose(perso). maj(gl) : gl = { D (g.donnees), t, pos (le corps affiché : x, z, cap), tete { lacet, tangage } } */
export function creerCorpsGlisse(pose) {
  if (!pose) return null;
  const V = () => new THREE.Vector3(), P = poseNeuve(), k = (pose.jambes[0].l1 + pose.jambes[0].l2) / JAMBE;
  P.hanches = V();
  const appuis = { S: null, O: null, main: null, mainS: null, mainO: null };
  for (const r in appuis) appuis[r] = { tenu: false, x: 0, z: 0, ex: 0, ey: 0, ez: 0, tLache: -9 };
  const A = V(), pole = V(), piv = V(), M = V(), H = V(), K = V(), qB = new THREE.Quaternion();
  const genou = { tenu: false, x: 0, z: 0, y: 0, dz: 0 }; // (le genou O sur l'herbe, et de combien le bassin s'est décalé pour lui)
  /**
   * Le relevé passe par le genou O (F.genouSol : { jusque, tibia }) : posé sur l'herbe, il ne bouge plus dans le monde ; le bassin
   * monte autour de lui (sa place devant s'en déduit, la cuisse garde sa longueur), et le tibia tourne sur l'herbe, du dedans vers
   * l'arrière (tibia : [t, degrés], de l'arrière vers le côté S). À jusque, les orteils O sont plantés, le genou quitte l'herbe.
   */
  function surLeGenou(F, c, l) {
    const G = F.genouSol, i = c > 0 ? 1 : 0, j = pose.jambes[i];
    if (t >= G.jusque) { P.hanches.z += genou.dz * (1 - lisse((t - G.jusque) / 0.2)); return; }
    pose.versHanche(i, pose.orienter(P.bl, P.bt, P.br, qB), H).add(P.hanches);
    if (!genou.tenu) {
      genou.tenu = true; genou.dz = 0;
      pose.genou(i, H, A.set(c * k * l(F.O, 1), k * l(F.O, 2), k * l(F.O, 3)), pole.set(c * l(F.genouO, 1), l(F.genouO, 2), l(F.genouO, 3)), K);
      versJeu(K.x, K.z, genou); genou.y = K.y;
    }
    versCorps(genou.x, genou.z, K); K.y = genou.y + (GENOU - genou.y) * lisse(t / 0.2);
    const dx = H.x - K.x, dy = H.y - K.y, d2 = j.l1 * j.l1 - dx * dx - dy * dy;
    genou.dz = (d2 > 0 ? K.z - Math.sqrt(d2) : K.z) - H.z; P.hanches.z += genou.dz;
  }
  /**
   * (26/12) Le genou qui se couche sur l'herbe (F.coucheO). La cheville passe juste sous la hanche : le genou a deux places sur l'herbe, d'un
   * côté ou de l'autre de la jambe, et il sautait de 50 cm de l'une à l'autre en une image. Il tourne donc de lui-même, à son cap, et la
   * cheville suit à la longueur du tibia (à 5 cm près de la fiche). A : la cheville, pole : vers le genou ; les deux sont repris.
   */
  function coucher(Kc, i, c, l) {
    const n = Kc.length - 1, w = lisse((t - Kc[0][0]) / 0.02) * lisse((Kc[n][0] - t) / 0.02); if (w <= 0) return;
    const j = pose.jambes[i]; pose.lieu(i ? 'rightupleg' : 'leftupleg', H); pose.genou(i, H, A, pole, K);
    const y = Math.max(GENOU, K.y), de = Math.sqrt(Math.max(1e-6, j.l1 * j.l1 - (H.y - y) ** 2)), cap = -c * l(Kc, 1) * DEG;
    M.set(H.x + de * Math.sin(cap), y, H.z + de * Math.cos(cap)); pole.copy(M).sub(H);
    A.lerp(M.addScaledVector(piv.copy(A).sub(M).normalize(), j.l2), w);
  }
  let D = null, t = 0, pos = null;
  /** Du monde au corps, et retour (sol ; x à sa gauche, z devant). */
  const versCorps = (x, z, out) => { const s = Math.sin(pos.cap), c = Math.cos(pos.cap), dx = x - pos.x, dz = z - pos.z; out.x = dx * c - dz * s; out.z = dx * s + dz * c; return out; };
  const versJeu = (x, z, out) => { const s = Math.sin(pos.cap), c = Math.cos(pos.cap); out.x = pos.x + x * c + z * s; out.z = pos.z - x * s + z * c; return out; };

  /** Un appui tenu pendant sa fenêtre [t0, t1] : q (x, z, vu du corps) reste où il est dans le monde ; puis l'écart s'efface. */
  function tenir(Z, fenetre, q) {
    const dedans = !!fenetre && t >= fenetre[0] && t <= fenetre[1];
    if (dedans) {
      if (!Z.tenu) { Z.tenu = true; versJeu(q.x, q.z, Z); }
      const x = q.x, z = q.z; versCorps(Z.x, Z.z, q); Z.ex = q.x - x; Z.ez = q.z - z;
      return;
    }
    if (Z.tenu) { Z.tenu = false; Z.tLache = t; }
    const r = 1 - lisse((t - Z.tLache) / RESTE);
    if (r > 0) { q.x += Z.ex * r; q.z += Z.ez * r; }
  }

  return {
    P,
    /** Un geste commence (la glissade, puis son relevé) : les appuis repartent de rien. */
    commencer() { genou.tenu = false; genou.dz = 0; for (const r in appuis) { const Z = appuis[r]; Z.tenu = false; Z.tLache = -9; } },
    maj(gl) {
      D = gl.D; t = gl.t; pos = gl.pos;
      const F = D.releve ?? D.F, c = D.c;
      const l = (K, i) => courbe(K, t, i);
      P.hanches.set(c * k * l(F.bassin, 2), k * l(F.bassin, 1), k * l(F.bassin, 3));
      P.bl = c * l(F.hanches, 1) * DEG; P.bt = l(F.hanches, 2) * DEG; P.br = c * l(F.hanches, 3) * DEG;
      P.tl = c * l(F.thorax, 1) * DEG; P.tt = l(F.thorax, 2) * DEG; P.tr = c * l(F.thorax, 3) * DEG;
      // la tête : droite, tournée vers la balle (60° du thorax au plus)
      P.hl = clamp(0.4 * c * l(F.tete, 1) * DEG + 0.6 * gl.tete.lacet, P.tl - 60 * DEG, P.tl + 60 * DEG);
      P.ht = 0.6 * l(F.tete, 2) * DEG + 0.4 * gl.tete.tangage; P.hr = c * l(F.tete, 3) * DEG;
      for (const r of ROLES) {
        const b = P.bras[(r === 'S') === (c > 0) ? 0 : 1], K = r === 'S' ? F.brasS : F.brasO;
        b.ouvert = l(K, 1) * DEG; b.devant = l(K, 2) * DEG; b.coude = l(K, 3) * DEG; b.dedans = l(K, 4) * DEG;
      }
      if (F.genouSol) surLeGenou(F, c, l);
      pose.poser(P);
      for (const r of ROLES) {
        const i = (r === 'S') === (c > 0) ? 0 : 1, Kc = F[r], Kp = F['pied' + r], Kg = F['genou' + r], Z = appuis[r];
        const lacet = c * l(Kp, 1) * DEG, tangage = l(Kp, 2) * DEG, roulis = c * l(Kp, 3) * DEG;
        A.set(c * k * l(Kc, 1), k * l(Kc, 2), k * l(Kc, 3));
        const w = F.plante?.[r], G = r === 'O' ? F.genouSol : null;
        if (G && t < G.jusque) {
          // le genou est posé : la cheville se déduit du tibia ; les orteils, eux, attendent d'être plantés
          const a = l(G.tibia, 1) * DEG, dy = A.y - K.y, h = Math.sqrt(Math.max(0, pose.jambes[i].l2 ** 2 - dy * dy));
          A.set(K.x + c * h * Math.sin(a), A.y, K.z - h * Math.cos(a));
          pose.pivot(i, lacet, tangage, roulis, piv).add(A); versJeu(piv.x, piv.z, Z); Z.tenu = true;
          pose.jambe(i, A, pole.copy(K).sub(pose.lieu(i ? 'rightupleg' : 'leftupleg', H)), lacet, tangage, roulis);
          continue;
        }
        if (w) {
          // planté, il roule sur l'avant de la semelle ou sur le talon : c'est ce point-là qui ne bouge pas
          pose.pivot(i, lacet, tangage, roulis, piv);
          piv.add(A); const y = piv.y; tenir(Z, w, piv);
          const pose1 = Z.tenu ? lisse((t - w[0] + 0.03) / 0.06) : 1 - lisse((t - w[1]) / RESTE);
          piv.y = Z.tenu || t > w[1] ? y * (1 - pose1) : y;
          A.copy(piv).sub(pose.pivot(i, lacet, tangage, roulis, M));
        }
        pole.set(c * l(Kg, 1), l(Kg, 2), l(Kg, 3));
        if (G && t < G.jusque + 0.16) { // (il quitte l'herbe là où il était)
          pole.normalize(); versCorps(genou.x, genou.z, K); K.y = GENOU;
          pole.lerp(K.sub(pose.lieu(i ? 'rightupleg' : 'leftupleg', H)).normalize(), 1 - lisse((t - G.jusque) / 0.16));
        }
        if (F['couche' + r]) coucher(F['couche' + r], i, c, l);
        pose.jambe(i, A, pole, lacet, tangage, roulis);
      }
      // à plat ventre (sim/reprises.js, DU_VENTRE) : les deux mains poussent, puis quittent l'herbe
      if (F.mains) {
        for (const r of ROLES) {
          const [x, z, part] = F.mains[r], tient = 1 - lisse((t - part + 0.02) / 0.12), i = (r === 'S') === (c > 0) ? 0 : 1, sg = i ? -1 : 1;
          M.set(c * k * x, PAUME * k, k * z); tenir(appuis['main' + r], [0, part + 0.1], M);
          if (tient > 0.001) pose.main(i, M, pole.set(sg * 0.8, 0.35, -0.5), sg * 24 * DEG, tient);
        }
        return;
      }
      // la main O sur l'herbe
      const Km = F.main ?? D.F.main, poids = F.main ? l(Km, 1) : 1 - lisse((t - F.plante.main + 0.04) / 0.1);
      if (poids > 0.001) {
        const n = F.main ? null : Km[Km.length - 1];
        M.set(c * k * (n ? n[2] : l(Km, 2)), PAUME * k, k * (n ? n[3] : l(Km, 3)));
        if (!F.main) tenir(appuis.main, [0, F.plante.main + 0.1], M);
        pose.main(c > 0 ? 1 : 0, M, pole.set(-c * 0.75, 0.25, -0.6), -c * 128 * DEG, poids);
      }
    },
  };
}
