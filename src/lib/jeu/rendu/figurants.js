// Les figurants du city de l'hippodrome de Marcq (15/12/2026, Sabri, vocal : « tout autour, des groupes de personnes
// qui sont en train de regarder le match et réagir […] une répartition bien organique et réaliste. Et aussi […] un
// arbitre, avec un maillot jaune, qui suit le jeu mais qui rentre pas dans le terrain, qui court le long »).
//
// Les spectateurs : de petits groupes (un, deux, trois, quatre) derrière la barrière d'en face et aux deux bouts, là où
// la caméra de la télé les voit, jamais devant elle. Ce sont les joueurs des autres équipes du dimanche et leurs amis :
// le même corps que les joueurs (personnage.js), une tête tirée au hasard (tete-pate.js, le kit), habillés pour
// l'hiver (17/12 : manteaux longs, capuches, bonnets, écharpes ; habillerHiver), debout, à peine remuants. Chacun suit le ballon du regard (le corps tourne un peu, sans jamais
// tourner le dos au terrain), à son rythme (le cycle d'attente décalé) ; à un tir, quelques-uns applaudissent ; à un
// but, presque tous célèbrent, chacun avec un petit retard.
//
// L'arbitre : maillot jaune, short et chaussettes noirs ; il court dehors, le long de la barrière d'en face (il ne
// rentre pas dans le terrain), à la hauteur du ballon, en pas chassés face au jeu quand il suit doucement, en courant
// quand il faut aller vite.
//
// Le repère est celui du plateau (x le long du terrain, la caméra de la télé du côté z < 0) ; le ballon du jeu (x, z)
// y est lu tel que match.js le pose (le jeu peut être retourné en miroir). Coût : un corps animé par figurant ; le nombre suit la qualité (8 en léger, 14 sur le téléphone,
// 22 sur l'ordinateur), et l'animation des spectateurs avance à 45 images par seconde au plus.
import * as THREE from "three";
import { creerPersonnage, TEINTE } from "../personnage.js";
import { hasard, tirerApparence } from "../tete-pate.js";
import { ecrireJoints } from "./lumiere.js";

// les tenues des spectateurs (teintes multipliées sur le maillot blanc du footballeur) et celle de l'arbitre
const KITS = {
  // (17/12, Sabri : « habillés en mode supporter […] des espèces de manteaux longs, capuchés, vu que c'est l'hiver »)
  // des teintes sobres d'hiver sur le haut à manches longues ; rien n'est posé sur le corps (son retour du 17/12)
  // (22/12 : plus claires et plus distinctes, sous la nouvelle lumière elles viraient toutes au brun ; ni camel ni kaki clair :
  // de loin, un haut couleur de peau passait pour un torse nu)
  sp_noir: { maillot: 0x2a2a2e, short: 0x1c1c20, chaussettes: 0x1c1c20 },
  sp_marine: { maillot: 0x2f4270, short: 0x20222a, chaussettes: 0x20222a },
  sp_sapin: { maillot: 0x3f6a5c, short: 0x232325, chaussettes: 0x232325 },
  sp_anthracite: { maillot: 0x62666e, short: 0x2a3348, chaussettes: 0x2a3348 },
  sp_bordeaux: { maillot: 0x7d2a38, short: 0x202024, chaussettes: 0x202024 },
  sp_jean: { maillot: 0x5f7ea6, short: 0x2a3348, chaussettes: 0x2a3348 },
  sp_gris: { maillot: 0x9a9da3, short: 0x232325, chaussettes: 0x232325 },
  sp_foret: { maillot: 0x345242, short: 0x1c1c20, chaussettes: 0x1c1c20 },
  arbitre: { maillot: 0xf2cf1d, short: 0x121214, chaussettes: 0x121214 },
};
Object.assign(TEINTE, KITS);
const TENUES_SP = Object.keys(KITS).filter((k) => k.startsWith("sp_"));

// les groupes : [x, z, combien, rayon] (repère du plateau ; barrière à x = ±16, z = ±10 ; l'arbitre court à z = 10,65)
const GROUPES = [
  [6.6, 12.4, 4, 0.9], [-11.2, 12.6, 3, 0.8], [-19.4, 3.6, 3, 0.8], [19.5, -2.2, 3, 0.8],
  [-2.4, 13.0, 2, 0.6], [12.8, 13.2, 2, 0.6], [-20.0, -4.2, 2, 0.6], [20.2, 5.8, 1, 0], [-15.6, 13.6, 1, 0], [1.8, 14.0, 1, 0],
];
const NOMBRE = { jeu: 8, jeuTel: 14, jeuPlein: 22, jeuUltra: 22 };
const ARBITRE_Z = 10.65, SOL = -0.08;
// les attentes debout du paquet « public » (tools/jeu-anims-manifest.mjs) : on attend, on regarde, on a froid
const ATTENTES = ["s_attend", "s_attend", "s_ennui", "s_pose", "s_froid"]; // (s_regarde retirée : jambes fléchies, « comme s'il allait jouer »)
const CELEB = ["cheering", "fist_pump", "clapping", "victory", "cheering", "clapping"];

const angleVers = (dx, dz) => Math.atan2(dx, dz);
const ecart = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/**
 * (22/12) L'ombre des figurants, qui sont hors de la carte des capsules (rendu/capsules.js) : pour chacun, une tache serrée
 * sous les pieds et une autre, longue, qui part à l'opposé du soleil. Un seul appel de dessin ; poser(i, x, z) : le i-ème a bougé.
 */
function creerTaches(scene, n) {
  const [x, y, z] = scene.userData.lumiere?.lampes?.[0] ?? [-0.5, 0.6, -0.6], h = Math.hypot(x, z) || 1, dx = -x / h, dz = -z / h, long = Math.min(4, (1.72 * h) / Math.max(0.2, y));
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -18,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4( position, 1.0 ); }",
    // (plus nette et plus sombre aux pieds, floue et pâle à la tête : y va de la tête, 1, aux pieds, -1)
    fragmentShader: "varying vec2 vUv; void main() { float k = 0.5 + 0.5 * vUv.y, l = mix( 0.62, 0.95, k ), a = ( 1.0 - smoothstep( l * mix( 0.45, 0.1, k ), l, abs( vUv.x ) ) ) * smoothstep( 1.0, 0.35, vUv.y ) * smoothstep( -1.0, -0.82, vUv.y ) * mix( 0.6, 0.34, k ); gl_FragColor = vec4( 0.0, 0.0, 0.0, a ); }" });
  const im = new THREE.InstancedMesh(g, m, n * 2); im.name = "ombres_figurants"; im.frustumCulled = false; im.renderOrder = 1; im.castShadow = false;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-dx, -dz)), p = new THREE.Vector3(), e = new THREE.Vector3();
  return { im, poser(i, px, pz) {
    im.setMatrixAt(i * 2, M.compose(p.set(px + dx * long * 0.47, SOL + 0.03, pz + dz * long * 0.47), q, e.set(0.62, 1, long * 1.06)));
    im.setMatrixAt(i * 2 + 1, M.compose(p.set(px + dx * 0.05, SOL + 0.032, pz + dz * 0.05), q, e.set(0.62, 1, 0.5))); im.instanceMatrix.needsUpdate = true;
  } };
}

/**
 * Crée les figurants dans scene (repère du plateau). Renvoie { maj(dt, M, bx, bz), groupe } : maj suit la simulation M
 * (la phase, le tir) et le ballon tel qu'il est posé dans le plateau (bx, bz : le jeu peut y être retourné en miroir).
 */
export async function creerFigurants({ scene, qualite = "jeuTel", reduit = false, graine = 2712 } = {}) {
  const r = hasard(graine);
  const groupe = new THREE.Group(); groupe.name = "st_gradins_figurants"; scene.add(groupe);
  const fine = qualite !== "jeuTel" && qualite !== "jeu";
  // les places, groupe par groupe, jusqu'au nombre voulu (les premiers groupes sont les mieux vus)
  const places = [];
  for (const [gx, gz, n, ray] of GROUPES) {
    const face = angleVers(-gx * 0.6, -gz); // le groupe regarde le terrain, un peu vers son centre
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + r() * 0.8, d = n > 1 ? ray * (0.55 + r() * 0.45) : 0;
      places.push({ x: gx + Math.cos(a) * d, z: gz + Math.sin(a) * d * 0.7, face: face + (r() - 0.5) * 0.5 });
    }
  }
  const voulus = Math.min(places.length, NOMBRE[qualite] ?? 14);
  const specs = places.slice(0, voulus).map((p) => ({ ...p, tenue: TENUES_SP[Math.floor(r() * TENUES_SP.length)], apparence: tirerApparence(r) }));
  const [arbitreP, ...persos] = await Promise.all([
    creerPersonnage({ modele: "footballeur", tenue: "arbitre", apparence: tirerApparence(r), teteFine: fine, packs: ["player"] }),
    ...specs.map((s) => creerPersonnage({ modele: "footballeur", tenue: s.tenue, apparence: s.apparence, teteFine: fine, packs: ["player", "celeb", "public"] })),
  ]);

  const spectateurs = persos.map((p, i) => {
    const s = specs[i]; p.racine.position.set(s.x, SOL, s.z); p.racine.rotation.y = s.face; groupe.add(p.racine);
    // (17/12, Sabri : « tu ne crées pas de vêtements dessus ») ni manteau, ni capuche, ni bonnet posés sur le corps
    // (17/12) une attente debout, à peine remuante (plus le repos du footballeur, qui sautille « comme s'il allait
    // jouer ») : chacun la sienne, décalée ; s'il manque le paquet, le repos d'avant
    const noms = ATTENTES.filter((n) => p.actions[n]), repos = noms.length ? noms[Math.floor(r() * noms.length)] : "idle";
    if (repos === "idle") p.loco(0); else p.boucle(repos, 0);
    const idle = p.actions[repos]; if (idle) { idle.time = r() * idle.getClip().duration; idle.setEffectiveTimeScale(0.85 + r() * 0.25); }
    return { p, repos, base: s.face, cap: s.face, reaction: null, attente: 0, accu: i % 2 ? 1 / 60 : 0 };
  });

  const arb = { p: arbitreP, x: 0, v: 0, cap: Math.PI, mode: "" };
  arbitreP.racine.position.set(0, SOL, ARBITRE_Z); arbitreP.racine.rotation.y = Math.PI; groupe.add(arbitreP.racine); arbitreP.loco(0);

  const taches = creerTaches(scene, spectateurs.length + 1); groupe.add(taches.im);
  spectateurs.forEach((q, i) => taches.poser(i + 1, q.p.racine.position.x, q.p.racine.position.z)); taches.poser(0, 0, ARBITRE_Z);

  let phasePrec = null, tirPrec = false;
  const balle = new THREE.Vector2();

  function reagir(liste, part, retardMax, duree) {
    for (const s of spectateurs) if (r() < part) { s.attente = r() * retardMax; s.reaction = { nom: liste[Math.floor(r() * liste.length)], reste: duree * (0.8 + r() * 0.5) }; }
  }

  function maj(dt, M, bx, bz) {
    if (!(dt > 0) || !M) return;
    const b = M.balle; balle.set(bx, bz);
    // les déclencheurs : le but (presque tous), le tir (quelques-uns)
    if (M.phase === "but" && phasePrec !== "but") reagir(CELEB, reduit ? 0.5 : 0.85, 0.6, 3.6);
    const tir = !!b.tir; if (tir && !tirPrec && M.phase === "jeu") reagir(["clapping", "fist_pump"], 0.25, 0.4, 1.6);
    phasePrec = M.phase; tirPrec = tir;

    for (const s of spectateurs) {
      const p = s.p;
      // le regard : le corps tourne vers le ballon, sans quitter le terrain des yeux (± 55° autour de sa place)
      const voulu = angleVers(balle.x - p.racine.position.x, balle.y - p.racine.position.z);
      const cible = s.base + THREE.MathUtils.clamp(ecart(voulu, s.base), -0.6, 0.6);
      s.cap += ecart(cible, s.cap) * Math.min(1, dt * 0.9); p.racine.rotation.y = s.cap;
      if (s.reaction) {
        if (s.attente > 0) s.attente -= dt;
        else if (!s.reaction.joue) { s.reaction.joue = true; if (!p.actions[s.reaction.nom] || !p.boucle(s.reaction.nom, 0.25)) s.reaction = null; }
        else if ((s.reaction.reste -= dt) <= 0) { s.reaction = null; p.boucle(s.repos, 0.6); }
      }
      // (leur animation avance à 45 images par seconde au plus, décalée d'un spectateur à l'autre)
      s.accu += dt; if (s.accu >= 1 / 45) { p.update(s.accu); ecrireJoints(p); s.accu = 0; }
    }

    // l'arbitre : à la hauteur du ballon (un peu en retrait vers le centre), dehors, le long de la barrière d'en face
    const cibleX = THREE.MathUtils.clamp(balle.x * 0.85, -14.5, 14.5), d = cibleX - arb.x;
    const vVoulue = THREE.MathUtils.clamp(d * 1.6, -6.8, 6.8), acc = 6 * dt;
    arb.v += THREE.MathUtils.clamp(vVoulue - arb.v, -acc, acc); if (Math.abs(d) < 0.25 && Math.abs(arb.v) < 0.6) arb.v *= Math.max(0, 1 - dt * 6);
    arb.x += arb.v * dt; const vit = Math.abs(arb.v), P = arb.p;
    P.racine.position.set(arb.x, SOL, ARBITRE_Z); taches.poser(0, arb.x, ARBITRE_Z);
    // lent : face au jeu, en pas chassés ; vite : il court dans le sens de sa course
    let capVoulu, force = null;
    if (vit < 0.45) capVoulu = angleVers(balle.x - arb.x, balle.y - ARBITRE_Z);
    else if (vit < 3.2) { capVoulu = Math.PI; force = arb.v > 0 ? "strafe_r" : "strafe_l"; }
    else capVoulu = arb.v > 0 ? Math.PI / 2 : -Math.PI / 2;
    capVoulu = Math.abs(ecart(capVoulu, Math.PI)) > 1.7 && vit < 0.45 ? Math.PI : capVoulu;
    arb.cap += ecart(capVoulu, arb.cap) * Math.min(1, dt * 5); P.racine.rotation.y = arb.cap;
    const mode = force ?? (vit < 0.45 ? "idle" : "loco");
    P.loco(vit, { force: force && P.actions[force] ? force : null, fade: mode !== arb.mode ? 0.3 : 0.25 }); arb.mode = mode;
    P.update(dt); ecrireJoints(P);
  }

  return { maj, groupe };
}
