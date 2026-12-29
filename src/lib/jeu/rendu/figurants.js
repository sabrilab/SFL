// Les figurants du city de l'hippodrome de Marcq (15/12/2026, Sabri, vocal : « tout autour, des groupes de personnes
// qui sont en train de regarder le match et réagir […] une répartition bien organique et réaliste. Et aussi […] un
// arbitre, avec un maillot jaune, qui suit le jeu mais qui rentre pas dans le terrain, qui court le long »).
//
// Les spectateurs : de petits groupes (un, deux, trois, quatre) derrière la barrière d'en face et aux deux bouts, là où
// la caméra de la télé les voit, jamais devant elle. Ce sont les joueurs des autres équipes du dimanche et leurs amis,
// habillés pour l'hiver (veste fermée, pantalon, baskets : rien n'est posé sur le corps, son retour du 17/12).
//
// (23/12) Ils étaient quatorze ou vingt-deux corps de joueur entiers, l'ancien modèle, la moitié de ce que le téléphone
// avait à dessiner ; ils se levaient d'un siège pour fêter un but. Ils sont maintenant une foule (rendu/foule.js) : un seul
// corps léger, dessiné d'un coup pour tous, le même nombre sur le téléphone et sur l'ordinateur. Et chacun a sa vie :
//   · il est pour une équipe, le plus souvent la même que ses voisins. Un but : les siens lèvent les bras, crient, sautent puis
//     applaudissent ; les autres se prennent la tête, regardent leurs pieds ou restent les mains sur les hanches ;
//   · une parade, un poteau, une frappe à côté, un petit pont, une faute, le coup de sifflet final : chacun son geste, à sa
//     seconde, et tout le monde ne réagit pas (MOMENTS) ;
//   · entre deux, il croise les bras, met les mains sur les hanches, a froid, ou raconte l'action à son voisin, qui tourne la tête ;
//   · ses yeux suivent le ballon, son corps aussi, d'un peu plus loin, sans jamais tourner le dos au terrain.
// Au ralenti du but, ils le revivent : le tampon du match ne les garde pas, revoir() rejoue leur joie au moment où la balle entre.
//
// L'arbitre : rendu/arbitre.js.
//
// Le repère est celui du plateau (x le long du terrain, la caméra de la télé du côté z < 0) ; le ballon du jeu (x, z)
// y est lu tel que match.js le pose (le jeu peut être retourné en miroir).
import * as THREE from "three";
import { hasard } from "../tete-pate.js";
import { creerFoule, COUPES } from "./foule.js";

// les tenues : le haut, le pantalon, les chaussures. Des teintes sobres d'hiver (22/12 : assez claires et distinctes pour ne pas
// virer toutes au brun sous le soleil bas ; ni camel ni kaki clair, de loin un haut couleur de peau passait pour un torse nu)
const TENUES = [
  [0x2a2a2e, 0x1c1c20, 0xe9e9e6], [0x2f4270, 0x20222a, 0xe9e9e6], [0x3f6a5c, 0x232325, 0x1d1d20], [0x62666e, 0x2a3348, 0xe9e9e6],
  [0x7d2a38, 0x202024, 0x1d1d20], [0x5f7ea6, 0x2a3348, 0xd9d4c8], [0x9a9da3, 0x232325, 0x1d1d20], [0x345242, 0x1c1c20, 0xd9d4c8],
];
// ceux de la créatrice de têtes (tete-pate.js, tirerApparence) : une peau, et des cheveux qui vont avec
const PEAUX = [0xdfb79d, 0xcb9d7f, 0xb68665, 0x8f6044, 0x694531, 0x472e24], POILS = [0x16110e, 0x241a14, 0x4a3120, 0x85552d, 0xc79d5c, 0x9b9994];

// les groupes : [x, z, combien, rayon] (repère du plateau ; barrière à x = ±16, z = ±10 ; l'arbitre court à z = 10,65)
const GROUPES = [
  [6.6, 12.4, 4, 0.9], [-11.2, 12.6, 3, 0.8], [-19.4, 3.6, 3, 0.8], [19.5, -2.2, 3, 0.8],
  [-2.4, 13.0, 2, 0.6], [12.8, 13.2, 2, 0.6], [-20.0, -4.2, 2, 0.6], [20.2, 5.8, 1, 0], [-15.6, 13.6, 1, 0], [1.8, 14.0, 1, 0],
];
const NOMBRE = { jeu: 13 }; // (la qualité « leger » s'arrête aux quatre premiers groupes)
/** La hauteur du sol autour du city (plateau-hippodrome.js) : le bitume jusqu'à 2,2 m de la barrière, l'herbe au-delà, cinq centimètres plus bas. */
export const solDehors = (x, z) => (Math.abs(x) < 18.2 && Math.abs(z) < 12.2 ? -0.07 : -0.118);
const ATTENTES = ["attend", "attend", "ennui", "pose", "froid"];

/**
 * Ce que chaque moment leur fait. force : un geste ne cède qu'à plus fort que lui (l'attente vaut 0). pour, contre : ceux qui sont
 * pour l'équipe à qui cela profite, et les autres : [la part qui réagit, le retard au plus (s), { geste: poids }, la suite s'il y en a
 * une : [geste, durée (s)]].
 */
const MOMENTS = {
  but: { force: 3, pour: [0.94, 0.45, { victoire: 3, crie: 2, poing: 3, acclame: 4 }, ["bravo", 4.5]], contre: [0.8, 0.8, { tete: 4, depit: 3, hanches: 2, ciel: 1 }] },
  parade: { force: 2, pour: [0.6, 0.6, { bravo: 4, poing: 1, allez: 2 }], contre: [0.6, 0.45, { tete: 4, ciel: 2, depit: 1 }] },
  poteau: { force: 2, pour: [0.2, 0.5, { tete: 1 }], contre: [0.8, 0.35, { tete: 5, ciel: 3 }] }, // (contre : ceux du tireur)
  rate: { force: 2, pour: [0.1, 0.6, { allez: 1 }], contre: [0.45, 0.6, { ciel: 3, depit: 2, tete: 1 }] },
  geste: { force: 1, pour: [0.4, 0.6, { montre: 3, acclame: 2, bravo: 3 }], contre: [0.12, 0.7, { montre: 1 }] },
  pont: { force: 2, pour: [0.7, 0.5, { acclame: 4, montre: 3, bravo: 2 }], contre: [0.45, 0.5, { tete: 2, montre: 2 }] },
  faute: { force: 1, pour: [0.5, 0.5, { proteste: 1 }], contre: [0, 0, {}] },
  tacle: { force: 1, pour: [0.25, 0.7, { bravo: 2, allez: 1 }], contre: [0, 0, {}] },
  allez: { force: 1, pour: [0.25, 1.2, { allez: 3, bravo: 2 }], contre: [0.25, 1.2, { allez: 3, bravo: 2 }] },
  fin: { force: 3, pour: [0.95, 0.9, { acclame: 4, victoire: 2, poing: 1, bravo: 2 }, ["bravo", 7]], contre: [0.8, 1.2, { bravo: 5, hanches: 2, depit: 1 }] },
};
const CALMES = new Set(["bravo", "hanches"]); // (mouvement réduit : ceux-là seulement)
const DUREES = { bravo: [2.2, 4.5], hanches: [3, 6] }; // (une boucle dure ce qu'on lui donne)

const TAU = 2 * Math.PI, angleVers = (dx, dz) => Math.atan2(dx, dz), borne = (v, a) => Math.max(-a, Math.min(a, v));
const ecart = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

/**
 * (22/12) L'ombre des figurants, qui sont hors de la carte des capsules (rendu/capsules.js) : pour chacun, une tache serrée
 * sous les pieds et une autre, longue, qui part à l'opposé du soleil. Un seul appel de dessin ; poser(i, x, z) : le i-ème a bougé.
 */
export function creerTaches(scene, n, sol = solDehors) {
  const [x, y, z] = scene.userData.lumiere?.lampes?.[0] ?? [-0.5, 0.6, -0.6], h = Math.hypot(x, z) || 1, dx = -x / h, dz = -z / h, long = Math.min(4, (1.72 * h) / Math.max(0.2, y));
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -18,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }",
    // (plus nette et plus sombre aux pieds, floue et pâle à la tête : y va de la tête, 1, aux pieds, -1)
    fragmentShader: "varying vec2 vUv; void main() { float k = 0.5 + 0.5 * vUv.y, l = mix( 0.62, 0.95, k ), a = ( 1.0 - smoothstep( l * mix( 0.45, 0.1, k ), l, abs( vUv.x ) ) ) * smoothstep( 1.0, 0.35, vUv.y ) * smoothstep( -1.0, -0.82, vUv.y ) * mix( 0.6, 0.34, k ); gl_FragColor = vec4( 0.0, 0.0, 0.0, a ); }" });
  const im = new THREE.InstancedMesh(g, m, n * 2); im.name = "ombres_figurants"; im.frustumCulled = false; im.renderOrder = 1; im.castShadow = false;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-dx, -dz)), p = new THREE.Vector3(), e = new THREE.Vector3();
  return { im, poser(i, px, pz) {
    const h0 = sol(px, pz);
    im.setMatrixAt(i * 2, M.compose(p.set(px + dx * long * 0.47, h0 + 0.01, pz + dz * long * 0.47), q, e.set(0.62, 1, long * 1.06)));
    im.setMatrixAt(i * 2 + 1, M.compose(p.set(px + dx * 0.05, h0 + 0.012, pz + dz * 0.05), q, e.set(0.62, 1, 0.5))); im.instanceMatrix.needsUpdate = true;
  } };
}

/**
 * Crée les spectateurs dans scene (repère du plateau). Renvoie { groupe, maj(dt, b), evenement(e, M), revoir(age, dt, premier, e, b), ecarter(x, z, r) } :
 * b, le ballon tel qu'il est posé dans le plateau ; evenement, un événement de la simulation (ils réagissent) ; revoir, une image du
 * ralenti, à `age` secondes du but de l'équipe e (premier : un nouveau plan commence).
 */
export async function creerFigurants({ scene, qualite = "jeuTel", reduit = false, graine = 2712, sol = solDehors, groupes = GROUPES, tenues = TENUES, caler = null } = {}) { // (29/12 : ceux du lieu, plateau-futsal.js et plateau-plage.js ; caler(p) : range une place, dans un rang de la tribune)
  const r = hasard(graine), entre = (a, b) => a + (b - a) * r(), un = (L) => L[Math.floor(r() * L.length)];
  const tirer = (P) => { const L = Object.entries(P).filter(([n]) => !reduit || CALMES.has(n)); let x = r() * L.reduce((s, [, p]) => s + p, 0); for (const [n, p] of L) if ((x -= p) <= 0) return n; return null; };

  // ── qui est là : groupe par groupe, jusqu'au nombre voulu (les premiers groupes sont les mieux vus) ──
  const places = [];
  groupes.forEach(([gx, gz, n, ray], groupe) => {
    const face = angleVers(-gx * 0.6, -gz), camp = r() < 0.5 ? 0 : 1; // (le groupe regarde le terrain, un peu vers son centre)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + r() * 0.8, d = n > 1 ? ray * (0.55 + r() * 0.45) : 0;
      places.push({ groupe, x: gx + Math.cos(a) * d, z: gz + Math.sin(a) * d * 0.7, face: face + (r() - 0.5) * 0.5, camp: r() < 0.8 ? camp : 1 - camp });
    }
  });
  if (caler) for (const p of places) caler(p);
  places.length = Math.min(places.length, NOMBRE[qualite] ?? places.length);
  const tas = tenues.map((_, i) => i).sort(() => r() - 0.5), coupes = COUPES.map((_, i) => i).sort(() => r() - 0.5); // (deux voisins ne sont jamais habillés ni coiffés pareil)
  const gens = places.map((p, i) => {
    const [haut, bas, chaussure] = tenues[tas[i % tas.length]], peau = Math.floor(r() * PEAUX.length), age = r();
    return { x: p.x, y: sol(p.x, p.z), z: p.z, cap: p.face, taille: entre(0.94, 1.04), carrure: entre(0.95, 1.08), cheveux: COUPES[coupes[i % coupes.length]], barbe: r() < 0.28 ? "courte" : r() < 0.2 ? "bouc" : null,
      couleurs: { peau: PEAUX[peau], haut, bas, chaussure, semelle: r() < 0.7 ? 0xf1f0ec : 0xa9825a, poil: age > 0.9 ? POILS[5] : POILS[Math.floor(r() * (peau > 2 ? 2 : 5))] } };
  });
  const F = await creerFoule(gens), groupe = new THREE.Group(); groupe.name = "st_gradins_figurants"; groupe.add(F.groupe); scene.add(groupe);
  { const suite = scene.onBeforeRender; scene.onBeforeRender = function (...a) { suite.apply(this, a); if (groupe.visible) F.voir(a[0], a[2]); }; } // (25/12 : la foule se règle sur la caméra qui dessine)
  const taches = creerTaches(scene, gens.length, sol); groupe.add(taches.im);

  const tous = F.gens.map((g, i) => {
    const p = places[i]; taches.poser(i, p.x, p.z); g.attend(un(ATTENTES), r(), entre(0.85, 1.1));
    return { g, base: p.face, camp: p.camp, voisins: places.flatMap((q, k) => (k !== i && q.groupe === p.groupe && Math.hypot(q.x - p.x, q.z - p.z) < 1.9 ? [k] : [])), force: 0, file: [], repos: entre(0.5, 9), vers: null, face: 0, fond: null };
  });

  // ── un geste, puis le suivant ──
  /** Met en file : [[dans combien de temps, geste, options]] ; force : ce que cela vaut face à la suite. */
  function prevoir(s, force, file) { s.force = force; s.file = file; s.vers = null; }
  function lancer(s, nom, o) { s.g.cesse(0.25); s.g.fait(nom, o); }
  const duree = (nom, d) => { const [a, b] = DUREES[nom] ?? [0, 0]; return d ?? (b ? entre(a, b) : undefined); };
  /** Un moment du match : pour, l'équipe à qui il profite (null : personne). net : à l'instant même, déjà en cours depuis `age` s (le ralenti). */
  function moment(nom, pour, age = null) {
    const X = MOMENTS[nom];
    for (const s of tous) {
      const [part, retard, P, suite] = pour == null || s.camp === pour ? X.pour : X.contre; if (s.force >= X.force || r() >= part * (reduit ? 0.6 : 1)) continue;
      const g = tirer(P); if (!g) continue; const t = r() * r() * retard + 0.08, d = duree(g), long = d ?? F.clips[g].duree, L = [[t, g, { duree: d, fondu: g === "bravo" || g === "hanches" ? 0.4 : 0.22 }]];
      if (suite) L.push([t + long - 0.25, suite[0], { duree: suite[1] * entre(0.6, 1.3), fondu: 0.4 }]);
      if (age != null) { const k = L.findLastIndex((q) => q[0] <= age); if (k >= 0) { const [de, n, o] = L[k]; L.splice(0, k + 1); lancer(s, n, { ...o, duree: o.duree && Math.max(0.2, o.duree - age + de), depuis: age - de, fondu: 0.001 }); } for (const q of L) q[0] -= age; }
      prevoir(s, X.force, L);
    }
  }

  // ── la vie ordinaire ──
  function attendre(s, dt, i) {
    if (s.file.length) {
      for (const q of s.file) q[0] -= dt;
      if (s.file[0][0] <= 0) { const [, nom, o] = s.file.shift(); lancer(s, nom, o); s.fond = null; }
      return;
    }
    if (s.vers && (s.vers.reste -= dt) <= 0) s.vers = null;
    if (s.force && !s.g.occupe) { s.force = 0; s.repos = entre(1.5, 7); }
    if (s.force || (s.repos -= dt) > 0) return;
    if (s.fond) { s.g.cesse(0.7); s.fond = null; s.repos = entre(3, 10); return; } // (il décroise les bras)
    if (s.g.occupe) { s.repos = 0.5; return; }
    const v = s.voisins.length ? un(s.voisins) : null, x = r(); s.repos = entre(4, 12);
    if (v != null && x < 0.3 && !tous[v].force && !tous[v].vers && !s.vers) { // il parle à son voisin, qui l'écoute
      s.g.fait("parle", { fondu: 0.4 }); s.vers = { i: v, reste: 4.4 }; tous[v].vers = { i, reste: 4.9 }; s.repos = 6;
    } else if (x < 0.72) { s.g.fait("croise", { fondu: 0.55 }); s.fond = "croise"; s.repos = entre(9, 24); }
    else if (x < 0.95) { s.g.fait("hanches", { fondu: 0.5 }); s.fond = "hanches"; s.repos = entre(6, 13); }
  }

  /** Où va sa tête, et son corps après elle. */
  function regarder(s, dt, b) {
    const g = s.g, dx = b.x - g.x, dz = b.z - g.z, voulu = angleVers(dx, dz);
    g.cap += ecart(s.base + borne(ecart(voulu, s.base), 0.6), g.cap) * Math.min(1, dt * 0.9);
    const o = s.vers && tous[s.vers.i].g, k = o ? 1 : 0; s.face += (k - s.face) * Math.min(1, dt * 5); // (il revient au jeu sans à-coup)
    const jeu = borne(ecart(voulu, g.cap), 1.05), autre = o ? borne(ecart(angleVers(o.x - g.x, o.z - g.z), g.cap), 1.15) : 0;
    g.regard.lacet = o ? autre * 0.92 : jeu; g.regard.tangage = o ? 0.02 : borne(Math.atan2(1.6 - b.y, Math.hypot(dx, dz)), 0.4) * 0.7;
  }
  function avancer(dt, b) { tous.forEach((s, i) => { attendre(s, dt, i); regarder(s, dt, b); }); F.maj(dt); }

  // ── ce que le match leur dit ──
  let tireur = null, tTir = -9, tGeste = -9;
  function evenement(e, M) {
    const eq = (i) => (i != null ? (M.joueurs[i]?.e ?? null) : null);
    switch (e.type) {
      case "frappe": tireur = eq(e.j); tTir = M.t; break;
      case "but": moment("but", e.e); break;
      case "parade": moment("parade", eq(e.j)); break;
      case "capte": if (e.tir) moment("parade", eq(e.j)); break;
      case "poteau": if (tireur != null && M.t - tTir < 3) moment("poteau", 1 - tireur); break;
      case "hors": if (tireur != null && M.t - tTir < 2.5 && e.genre !== "touche") { moment("rate", 1 - tireur); tireur = null; } break;
      case "petitPont": if (e.passe) moment("pont", eq(e.j)); break;
      case "sombrero": moment("pont", eq(e.j)); break;
      case "trompe": case "charge": if (M.t - tGeste > 5) { tGeste = M.t; moment("geste", eq(e.j)); } break;
      case "faute": moment("faute", eq(e.o)); break;
      case "tacleBalle": if (e.propre) moment("tacle", eq(e.j)); break;
      case "engagement": moment("allez", null); break;
      case "mitemps": moment("fin", null); break;
      case "fin": moment("fin", M.score[0] === M.score[1] ? null : M.score[0] > M.score[1] ? 0 : 1); break;
      default: break;
    }
  }

  let vu = true;
  return {
    groupe, evenement,
    maj(dt, b) { if (dt > 0) avancer(dt, b); },
    /** (25/12) Un corner, vu de derrière le tireur : ceux qui sont à moins de r m de la caméra (x, z) s'en vont, le temps du plan ; sans r, ils reviennent. */
    ecarter(x, z, r = 0) {
      tous.forEach((s, i) => { const p = places[i], la = !(Math.hypot(p.x - x, p.z - z) < r); s.g.y = la ? sol(p.x, p.z) : -40; taches.poser(i, p.x, la ? p.z : 9e3); });
    },
    revoir(age, dt, premier, e, b) {
      if (premier) { for (const s of tous) { s.g.cesse(0.001); s.force = 0; s.file = []; s.fond = null; s.vers = null; s.repos = 9; } F.maj(0.01); vu = age >= 0; if (vu) moment("but", e, age); }
      else if (!vu && age >= 0) { vu = true; moment("but", e); }
      avancer(dt, b);
    },
  };
}
