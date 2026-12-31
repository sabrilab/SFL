// Deux corps qui se tiennent (25/12, les fêtes à deux : sim/fete-duo.js, rendu/fetes.js). Une fiche dessine un corps dans son repère à lui ;
// ici, ce qui touche l'autre se cale sur lui, tel qu'il est à l'image : sa taille, sa pose, sa respiration.
//
//   · les mains (fiche, prises) : { ou, k: [t, poids] } par main ; ou, l'endroit de l'autre où elle se pose ;
//   · les jambes (fiche, tour) : [t, poids] : les chevilles se croisent derrière lui, les genoux de chaque côté ;
//   · un pied (fiche, pose) : { S: [t, poids] } : posé à plat sur la cuisse de l'autre, qui a un genou à terre devant lui.
//
// Les corps sont posés l'un après l'autre : celui qui vient en premier lit l'autre tel qu'il était une image plus tôt. Ils bougent ensemble,
// l'écart ne se voit pas (moins d'un centimètre).
//
// Repère : le corps de celui qui tient (x : sa gauche, y : en haut, z : devant lui), en mètres. la, av : la gauche et l'avant de l'autre.
import * as THREE from 'three';

const DEG = Math.PI / 180;
/** Le rayon d'une cuisse à mi-longueur, avec le short (m) ; un buste, du milieu des épaules à la peau du dos, et à celle de la poitrine. */
const CUISSE = 0.074, DOS = 0.118, POITRINE = 0.142;
/** Sa chaussure posée sur une cuisse : la cheville à tant du genou (part de la cuisse), la semelle enfoncée d'un rien dans le short (m). */
const POSE = { part: 0.88, enfonce: 0.006 };
/** Où se croisent les chevilles derrière lui (m, comptées du milieu de ses hanches) : en arrière, en haut, passé le milieu ; celle du pied S par-dessus l'autre. */
const TOUR = { S: [-0.315, 0.095, 0.05], O: [-0.245, 0.03, 0.05], genou: [0.82, 0.35, 0.3], pointe: 26 };

/** pose : creerPose(perso) ; Mb : creerMembres(pose). */
export function creerPrises(pose, Mb) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  // l'autre : ses hanches (gauche, droite), ses genoux, ses chevilles, l'avant de ses pieds, ses épaules, sa tête
  const HA = [V(), V()], GE = [V(), V()], PI = [V(), V()], OR = [V(), V()], EP = [V(), V()], TE = V(), B = V(), E = V(), la = V(), av = V();
  const C = V(), PT = V(), N = V(), d = V(), pole = V(), M = V(), w = V(), u = V(), A = V(), K = V(), qM = Q(), qP = Q(), kM = pose.tailleMain;
  const NOMS = [['leftupleg', 'rightupleg', HA], ['leftleg', 'rightleg', GE], ['leftfoot', 'rightfoot', PI], ['lefttoebase', 'righttoebase', OR], ['leftarm', 'rightarm', EP]];
  let va = 0; // (le chiffon du cireur : de quel côté il est tiré, -1 à 1)
  /** L'autre, vu d'ici ; false s'il n'est pas là. */
  function lire(q) {
    const b = q?.rig?.bones; if (!b) return false;
    for (const [g, dr, P] of NOMS) { pose.duMonde(b.get(g).obj.getWorldPosition(P[0])); pose.duMonde(b.get(dr).obj.getWorldPosition(P[1])); }
    pose.duMonde(b.get('head').obj.getWorldPosition(TE));
    B.addVectors(HA[0], HA[1]).multiplyScalar(0.5); E.addVectors(EP[0], EP[1]).multiplyScalar(0.5);
    la.subVectors(HA[0], HA[1]).normalize(); av.crossVectors(la, w.set(0, 1, 0)).normalize();
    return true;
  }
  /** La main i à plat en C, sur une peau tournée vers N, les doigts vers d. */
  function aPlat(i) { N.normalize(); d.addScaledVector(N, -d.dot(N)).normalize(); M.copy(C).addScaledVector(N, 0.026 * kM).addScaledVector(d, -0.082 * kM); w.copy(N).negate(); pose.mainVers(i, d, w, qM); }
  const OU = {
    /** (31/12, la main tendue) Sa main dans la mienne, paume contre paume : le bras va droit vers elle, les doigts se referment dessus. */
    saMain(i, sg) {
      C.copy(PT); d.subVectors(PT, pose.lieu(i ? 'rightarm' : 'leftarm', w)).normalize(); d.x -= sg * 0.12; N.set(sg, 0.1, 0); aPlat(i); pole.set(sg * 0.55, -0.8, -0.15).normalize();
    },
    /** Sous sa cuisse, celle qui est de mon côté : la main vient de l'extérieur et la soulève. (il me fait face : ma gauche tient sa droite) */
    sousCuisse(i, sg) {
      const q = 1 - i; u.subVectors(GE[q], HA[q]); C.copy(HA[q]).addScaledVector(u, 0.4); u.normalize();
      N.set(0, -1, 0).addScaledVector(u, u.y).normalize(); C.addScaledVector(N, CUISSE); d.set(-sg * 0.85, 0.1, 0.5); aPlat(i); pole.set(sg * 0.95, -0.25, -0.35);
    },
    /** (il est sur mon dos, tourné comme moi) Sous sa cuisse, passé le milieu : mon bras fait le tour par dehors et la porte. */
    sesCuisses(i, sg) {
      u.subVectors(GE[i], HA[i]); C.copy(HA[i]).addScaledVector(u, 0.62); u.normalize();
      N.set(0, -1, 0).addScaledVector(u, u.y).normalize(); C.addScaledVector(N, CUISSE); d.set(-sg * 0.9, 0.05, 0.3); aPlat(i); M.y -= 0.012; pole.set(sg, 0.12, -0.08);
    },
    /** (je suis sur son dos) En travers de sa poitrine, par-dessus son épaule. */
    saPoitrine(i, sg) {
      C.copy(E).addScaledVector(la, -sg * 0.05).addScaledVector(av, POITRINE); C.y -= i ? 0.13 : 0.09; N.copy(av); N.y += 0.2; d.copy(la).multiplyScalar(-sg * 0.85); d.y -= 0.45; aPlat(i); pole.set(sg * 0.75, 0.25, 0.55);
    },
    /** Au creux de ses reins : je l'attrape par la taille, une main au-dessus de l'autre. */
    saTaille(i, sg) {
      C.copy(E).sub(B).multiplyScalar(i ? 0.44 : 0.3).add(B).addScaledVector(av, -DOS); C.x += sg * 0.005; N.copy(av).negate(); d.set(-sg * 0.95, 0.22, 0); aPlat(i); pole.set(sg * 0.95, -0.15, -0.05);
    },
    /** Dans son dos, par-dessus son épaule : il me fait face, je suis plus haut que lui. */
    sonDos(i, sg) {
      C.copy(E).addScaledVector(la, sg * 0.045).addScaledVector(av, -DOS); C.y -= 0.075; N.copy(av).negate(); N.y += 0.12; d.copy(la).multiplyScalar(sg * 0.55); d.y -= 0.8; aPlat(i); pole.set(sg * 0.95, 0.35, -0.1);
    },
    /** Sur son épaule, celle qui est de mon côté : je me penche en arrière, le bras tendu. */
    sonEpaule(i, sg) {
      C.copy(EP[1 - i]).addScaledVector(la, sg * 0.035).addScaledVector(av, -0.03); C.y += 0.062; N.set(sg * 0.15, 1, 0); d.copy(av).multiplyScalar(-0.95); d.y -= 0.25; aPlat(i); pole.set(sg * 0.95, -0.2, 0);
    },
    /** (31/12, la main tendue) Une tape sur le rond de son épaule, celle qui est de mon côté : la paume dessus, les doigts vers son dos. */
    sonBras(i, sg) {
      C.copy(EP[1 - i]).addScaledVector(la, -sg * 0.045).addScaledVector(av, -0.005); C.y += 0.03; N.copy(la).multiplyScalar(-sg * 0.8); N.y += 0.7; d.copy(av).multiplyScalar(-0.95); d.y -= 0.2; aPlat(i); pole.set(sg * 0.85, -0.5, 0);
    },
    /** Autour de son cou : la main sur l'épaule d'en face, derrière la nuque. */
    sonCou(i, sg) {
      C.copy(E).addScaledVector(la, sg * 0.1).addScaledVector(av, -0.085); C.y += 0.03; N.copy(av).multiplyScalar(-0.75); N.y += 0.66; d.copy(la).multiplyScalar(sg * 0.95); d.y -= 0.3; aPlat(i); pole.set(sg * 0.9, 0.25, 0.1);
    },
    /**
     * (le cireur : il a posé son pied sur ma cuisse) Un poing de chaque côté du bout de sa chaussure, comme sur un chiffon passé par-dessus : l'un tire
     * vers le bas quand l'autre remonte (va).
     */
    saChaussure(i, sg) {
      const q = PI[0].y > PI[1].y ? 0 : 1, s = sg * va; u.subVectors(OR[q], PI[q]).normalize(); N.set(0, 1, 0).addScaledVector(u, -u.y).normalize();
      C.copy(OR[q]).addScaledVector(u, -0.012).addScaledVector(N, 0.052 - 0.05 * s); C.x += sg * (0.088 + 0.012 * s);
      d.set(-sg * 0.32, -0.42, 0.85).normalize(); M.copy(C).addScaledVector(d, -0.072 * kM); w.set(-sg, -0.2, -0.15); pose.mainVers(i, d, w, qM); pole.set(sg * 0.95, 0.1 + 0.25 * s, -0.42);
    },
  };
  const M2 = V(), pole2 = V(), qM2 = Q();
  /** (31/12) Où les deux mains se tiennent, devant moi : à y de haut, à z (rendu/fetes.js, POIGNEE). */
  const ici = (y, z) => PT.set(0, y, z);
  // le chemin d'une main qui vient prendre : elle fait le tour par dehors, au lieu de traverser ce qu'elle va tenir (m, de côté, en haut, devant)
  const TOURNE = { saMain: [0.05, -0.02, -0.08], sonBras: [0.12, 0.04, 0], sousCuisse: [0.3, -0.25, 0], sesCuisses: [0.45, -0.32, 0], saTaille: [0.55, 0, 0.12], sonDos: [0.32, 0.2, 0], sonCou: [0.3, 0.22, 0], sonEpaule: [0.1, 0.12, 0], saPoitrine: [0.26, 0.12, 0.3], saChaussure: [0.14, 0.16, -0.06] };
  /** La main i va à l'endroit ou de l'autre, avec ce poids ; puis de là à l'endroit puis, à mesure que vers va de 0 à 1. frotte : où en est le chiffon. */
  function main(ou, i, poids, puis = null, vers = 0, frotte = 0) {
    const sg = i ? -1 : 1; va = frotte; OU[ou](i, sg);
    if (puis && vers > 0) {
      M2.copy(M); pole2.copy(pole); qM2.copy(qM); OU[puis](i, sg);
      // (elle passe par-dehors, sans traverser ce qu'il tient)
      M.lerp(M2, 1 - vers); M.x += sg * 0.42 * vers * (1 - vers); qM.slerp(qM2, 1 - vers); pole.lerp(pole2, 1 - vers).normalize();
    }
    const V0 = TOURNE[ou], q = 1 - poids; M.x += sg * V0[0] * q; M.y += V0[1] * q; M.z += V0[2] * q;
    pose.main(i, M, pole, qM, poids);
  }
  /** La jambe L (la hanche en L.H) autour de lui : L.A, L.pole et L.q y vont, avec ce poids. role : 'S' ou 'O'. */
  function tour(L, role, poids) {
    const T = TOUR[role], sg = L.sg;
    A.copy(B).addScaledVector(av, T[0]).addScaledVector(la, sg * T[2]); A.y += T[1]; pole.set(sg * TOUR.genou[0], TOUR.genou[1], TOUR.genou[2]).normalize();
    pose.genou(L.i, L.H, A, pole, K);
    // (le tibia et son avant, tels que le genou les met : le pied suit)
    u.subVectors(K, L.H).normalize(); Mb.s.subVectors(A, K).normalize(); Mb.kt.copy(u).addScaledVector(Mb.s, -u.dot(Mb.s)).normalize(); Mb.piedLibre(L, TOUR.pointe * DEG, qP);
    L.A.lerp(A, poids); L.pole.lerp(pole, poids).normalize(); L.q.slerp(qP, poids);
  }
  /** Le pied de la jambe L posé sur sa cuisse à lui, celle dont le genou est levé : la semelle à plat le long d'elle, la pointe vers son ventre. */
  function surSaCuisse(L, poids) {
    const q = GE[0].y > GE[1].y ? 0 : 1, J = pose.jambes[L.i]; u.subVectors(GE[q], HA[q]); const l = u.length(); u.multiplyScalar(1 / l);
    N.set(0, 1, 0).addScaledVector(u, -u.y).normalize(); d.copy(u).negate(); pose.piedVers(L.i, d, N, qP);
    A.copy(HA[q]).addScaledVector(u, POSE.part * l).addScaledVector(N, CUISSE - POSE.enfonce - J.talon.y); pole.set(L.sg * 0.3, 0.55, 0.8).normalize();
    L.A.lerp(A, poids); L.pole.lerp(pole, poids).normalize(); L.q.slerp(qP, poids);
  }
  /** La main i sur sa propre hanche, le coude dehors (RB : son bassin). */
  function maHanche(i, RB, poids) {
    const sg = i ? -1 : 1; pose.lieu('hips', K); C.set(sg * 0.168, 0.05, -0.005).applyQuaternion(RB).add(K); N.set(sg, 0.12, 0).applyQuaternion(RB); d.set(-sg * 0.12, -0.42, 0.9).applyQuaternion(RB);
    aPlat(i); pole.set(sg * 0.9, 0.05, -0.55).applyQuaternion(RB); pose.main(i, M, pole, qM, poids);
  }
  /** La main i sur sa propre cuisse, celle de la jambe L (déjà posée), juste au-dessus du genou, le coude dehors. */
  function maCuisse(i, L, poids) {
    const sg = i ? -1 : 1; pose.genou(L.i, L.H, L.A, L.pole, K); u.subVectors(K, L.H).normalize();
    N.set(0, 1, 0).addScaledVector(u, -u.y).normalize(); C.copy(K).addScaledVector(u, -0.085).addScaledVector(N, 0.066); d.copy(u); d.x -= sg * 0.45; aPlat(i); pole.set(sg * 0.9, 0.3, -0.25).normalize();
    pose.main(i, M, pole, qM, poids);
  }
  /** La main i devant son épaule, l'avant-bras vers nous, le pouce en l'air ; pousse : de combien elle s'avance (m). */
  function monPouce(i, poids, pousse) {
    const sg = i ? -1 : 1; pose.lieu(i ? 'rightarm' : 'leftarm', M); M.x += sg * 0.035; M.y -= 0.135 - 0.3 * pousse; M.z += 0.3 + pousse;
    d.set(-sg * 0.24, 0.3, 0.92).normalize(); w.set(-sg, 0.06, -0.26); pose.mainVers(i, d, w, qM); pole.set(sg * 0.62, -0.8, -0.1); pose.main(i, M, pole, qM, poids);
  }
  return { lire, ici, main, tour, surSaCuisse, maHanche, maCuisse, monPouce };
}
