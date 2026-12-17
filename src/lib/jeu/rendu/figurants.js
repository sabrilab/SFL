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

// les tenues des spectateurs (teintes multipliées sur le maillot blanc du footballeur) et celle de l'arbitre
const KITS = {
  // (17/12, Sabri : « habillés en mode supporter […] des espèces de manteaux longs, capuchés, vu que c'est l'hiver »)
  // le maillot à manches longues devient le haut du manteau (sa teinte), le short et les chaussettes le pantalon
  sp_noir: { maillot: 0x1d1d20, short: 0x16161a, chaussettes: 0x16161a },
  sp_marine: { maillot: 0x222c44, short: 0x1a1c22, chaussettes: 0x1a1c22 },
  sp_kaki: { maillot: 0x4b4d37, short: 0x1c1c1e, chaussettes: 0x1c1c1e },
  sp_anthracite: { maillot: 0x4a4c50, short: 0x232a3a, chaussettes: 0x232a3a },
  sp_bordeaux: { maillot: 0x5c1f29, short: 0x1a1a1d, chaussettes: 0x1a1a1d },
  sp_camel: { maillot: 0x6e5334, short: 0x232a3a, chaussettes: 0x232a3a },
  sp_gris: { maillot: 0x34363b, short: 0x1c1c1e, chaussettes: 0x1c1c1e },
  sp_foret: { maillot: 0x24382d, short: 0x16161a, chaussettes: 0x16161a },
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
const ATTENTES = ["s_attend", "s_attend", "s_regarde", "s_ennui", "s_pose", "s_froid"];
const ECHARPES = [0x8a1c24, 0xe8e6df, 0x1d1d20, 0x2b4a7a, 0xc9a227, 0x3c5a3a];
const CELEB = ["cheering", "fist_pump", "clapping", "victory", "cheering", "clapping"];

const angleVers = (dx, dz) => Math.atan2(dx, dz);
const ecart = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

/**
 * (17/12) L'hiver sur un spectateur : le manteau long (un pan qui descend des hanches jusque sous le genou, de la
 * teinte du haut), puis au choix la capuche relevée, un bonnet, ou rien, et parfois une écharpe. Des pièces rigides
 * accrochées aux os (hanches, tête) : les attentes debout bougent peu, rien ne traverse. Renvoie de quoi libérer.
 */
function habillerHiver(p, tenue, r) {
  const jeter = [];
  const mat = (hex, rug = 0.92) => { const m = new THREE.MeshStandardMaterial({ color: hex, roughness: rug, metalness: 0, side: THREE.DoubleSide }); jeter.push(m); return m; };
  const geo = (g) => { jeter.push(g); return g; };
  p.racine.updateMatrixWorld(true);
  const hanches = p.os.hips, couleur = KITS[tenue].maillot, q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  let pendre = null; // le pan reste d'aplomb : les hanches roulent dans l'attente, pas le manteau
  if (hanches) {
    const sw = hanches.getWorldScale(new THREE.Vector3()).x || 1;
    const droit = new THREE.Group(); // remis droit : l'os des hanches n'a pas les axes du monde
    droit.quaternion.copy(hanches.getWorldQuaternion(q).invert()).multiply(p.racine.getWorldQuaternion(new THREE.Quaternion()));
    droit.scale.setScalar(1 / sw); hanches.add(droit);
    // le pan épouse la taille puis s'évase à peine (profil tourné) : il part au-dessus des hanches, sous le haut,
    // pour qu'on ne voie ni marche ni jour entre le buste et lui ; il s'arrête au-dessus du genou
    const long = 0.44 + r() * 0.08;
    const profil = [[0.15, 0.25], [0.162, 0.19], [0.184, 0.12], [0.212, 0.05], [0.232, -0.03], [0.24, -long * 0.5], [0.246, -long], [0.236, -long - 0.012]].map(([x, y]) => new THREE.Vector2(x, y));
    const pan = new THREE.Mesh(geo(new THREE.LatheGeometry(profil, 18)), mat(couleur));
    pan.scale.set(1, 1, 0.86); pan.castShadow = true; droit.add(pan);
    // la fermeture du manteau : un liseré sombre devant, de la taille à l'ourlet
    const fermeture = new THREE.Mesh(geo(new THREE.LatheGeometry(profil.slice(0, -1), 1, -0.028, 0.056)), mat(0x0c0c0e));
    fermeture.scale.set(1.006, 1, 0.86 * 1.006); droit.add(fermeture);
    pendre = () => droit.quaternion.copy(hanches.getWorldQuaternion(q).invert()).multiply(p.racine.getWorldQuaternion(q2));
  }
  const tete = p.tete, tirage = r();
  if (tete) {
    const boite = new THREE.Box3(), b1 = new THREE.Box3();
    tete.traverse((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox(); o.updateMatrix(); b1.copy(o.geometry.boundingBox); if (o !== tete && o.parent === tete) b1.applyMatrix4(o.matrix); boite.union(b1); } });
    if (!boite.isEmpty()) {
      const c = boite.getCenter(new THREE.Vector3()), d = boite.getSize(new THREE.Vector3());
      if (tirage < 0.45) { // la capuche relevée : une coque ouverte devant
        const capuche = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 18, 12, Math.PI / 2 + 0.72, 2 * Math.PI - 1.44, 0, Math.PI * 0.8)), mat(couleur));
        capuche.scale.set(d.x * 0.55, d.y * 0.56, d.z * 0.6); capuche.position.set(c.x, c.y + d.y * 0.03, c.z - d.z * 0.12); tete.add(capuche);
      } else if (tirage < 0.8) { // le bonnet
        const bonnet = new THREE.Mesh(geo(new THREE.SphereGeometry(1, 16, 8, 0, 2 * Math.PI, 0, Math.PI * 0.5)), mat(ECHARPES[Math.floor(r() * ECHARPES.length)], 1));
        bonnet.scale.set(d.x * 0.56, d.y * 0.46, d.z * 0.57); bonnet.position.set(c.x, c.y + d.y * 0.1, c.z - d.z * 0.03); tete.add(bonnet);
      }
      if (r() < 0.5) { // l'écharpe, autour du cou
        const echarpe = new THREE.Mesh(geo(new THREE.TorusGeometry(d.x * 0.33, d.x * 0.13, 8, 16)), mat(ECHARPES[Math.floor(r() * ECHARPES.length)], 1));
        echarpe.rotation.x = Math.PI / 2; echarpe.scale.set(1, 1.1, 1); echarpe.position.set(c.x, boite.min.y + d.y * 0.1, c.z - d.z * 0.06); tete.add(echarpe);
      }
    }
  }
  return { jeter, pendre };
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
    const { pendre } = habillerHiver(p, s.tenue, r);
    // (17/12) une attente debout, à peine remuante (plus le repos du footballeur, qui sautille « comme s'il allait
    // jouer ») : chacun la sienne, décalée ; s'il manque le paquet, le repos d'avant
    const noms = ATTENTES.filter((n) => p.actions[n]), repos = noms.length ? noms[Math.floor(r() * noms.length)] : "idle";
    if (repos === "idle") p.loco(0); else p.boucle(repos, 0);
    const idle = p.actions[repos]; if (idle) { idle.time = r() * idle.getClip().duration; idle.setEffectiveTimeScale(0.85 + r() * 0.25); }
    return { p, repos, pendre, base: s.face, cap: s.face, reaction: null, attente: 0, accu: i % 2 ? 1 / 60 : 0 };
  });

  const arb = { p: arbitreP, x: 0, v: 0, cap: Math.PI, mode: "" };
  arbitreP.racine.position.set(0, SOL, ARBITRE_Z); arbitreP.racine.rotation.y = Math.PI; groupe.add(arbitreP.racine); arbitreP.loco(0);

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
      s.accu += dt; if (s.accu >= 1 / 45) { p.update(s.accu); s.accu = 0; s.pendre?.(); }
    }

    // l'arbitre : à la hauteur du ballon (un peu en retrait vers le centre), dehors, le long de la barrière d'en face
    const cibleX = THREE.MathUtils.clamp(balle.x * 0.85, -14.5, 14.5), d = cibleX - arb.x;
    const vVoulue = THREE.MathUtils.clamp(d * 1.6, -6.8, 6.8), acc = 6 * dt;
    arb.v += THREE.MathUtils.clamp(vVoulue - arb.v, -acc, acc); if (Math.abs(d) < 0.25 && Math.abs(arb.v) < 0.6) arb.v *= Math.max(0, 1 - dt * 6);
    arb.x += arb.v * dt; const vit = Math.abs(arb.v), P = arb.p;
    P.racine.position.set(arb.x, SOL, ARBITRE_Z);
    // lent : face au jeu, en pas chassés ; vite : il court dans le sens de sa course
    let capVoulu, force = null;
    if (vit < 0.45) capVoulu = angleVers(balle.x - arb.x, balle.y - ARBITRE_Z);
    else if (vit < 3.2) { capVoulu = Math.PI; force = arb.v > 0 ? "strafe_r" : "strafe_l"; }
    else capVoulu = arb.v > 0 ? Math.PI / 2 : -Math.PI / 2;
    capVoulu = Math.abs(ecart(capVoulu, Math.PI)) > 1.7 && vit < 0.45 ? Math.PI : capVoulu;
    arb.cap += ecart(capVoulu, arb.cap) * Math.min(1, dt * 5); P.racine.rotation.y = arb.cap;
    const mode = force ?? (vit < 0.45 ? "idle" : "loco");
    P.loco(vit, { force: force && P.actions[force] ? force : null, fade: mode !== arb.mode ? 0.3 : 0.25 }); arb.mode = mode;
    P.update(dt);
  }

  return { maj, groupe };
}
