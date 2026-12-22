// Le un contre un de rue à l'image (22/12/2026). Le jeu est celui des matchs, tenu par duel.js ; ici on le montre dans la
// ville : les deux corps confiés à l'animateur du match (corps.js), le ballon de la balade, l'anneau et la flèche du tir, le
// point de chute, les sons, et la caméra derrière le joueur. Les commandes aussi sont celles des matchs : l'écran tactile
// (entrees/tactile.js) ou le clavier (entrees/clavier.js). La cage est posée par la ville (cage.js), ses cotes sont celles du
// terrain de rue du moteur.
import * as THREE from 'three';
import { TERRAINS, poserTerrain } from '../sim/constantes.js';
import { balleInterpolee, joueurInterpole } from '../sim/boucle.js';
import { porteur } from '../sim/gestes.js';
import { creerChute } from '../rendu/chute.js';
import { etatAnim } from '../rendu/etat.js';
import { planSons } from '../rendu/son.js';
import { TOUCHES_JEU, cleDe, creerEtatClavier, etatDepuisTouches } from '../entrees/clavier.js';
import { creerTactile, etatTactile, relacher } from '../entrees/tactile.js';
import { confier } from './corps.js';
import { LUI, MOI, creerDuel, reperes, versEcran } from './duel.js';
import { RAYON } from './joueur.js';

/** La hauteur de la résine au-dessus de la rue (cage.js). */
export const SOL = 0.04;
const GROS = 1.12, DY = RAYON * (GROS - 1), X = TERRAINS.rue.Tl / 2, Z = TERRAINS.rue.TL / 2, PLACES = { KeyW: 'arrowup', KeyS: 'arrowdown', KeyA: 'arrowleft', KeyD: 'arrowright' };
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), adouci = (u) => u * u * (3 - 2 * u);

/**
 * Le clavier, une manette de touches comme dans les matchs. Dans la ville on marche avec ZQSD : on continue ici ; qui joue aux
 * flèches garde toutes les lettres du match. F : le dribble avec la balle, le tacle glissé sans elle.
 */
function creerTouches(phase) {
  const tenues = new Set(), parCode = new Map(), etat = Object.assign(creerEtatClavier(), { dribble: { x: 0, y: 0, n: 0 } }); let fleches = false, vu = -1e9;
  const bas = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const cle = cleDe(e.key, e.code); if (cle.startsWith('arrow')) fleches = true; else if (e.code === 'KeyW' || e.code === 'KeyA') fleches = false;
    const f = e.code === 'KeyF', k = f ? 's' : (!fleches && PLACES[e.code]) || cle; if (!f && !TOUCHES_JEU.has(k)) return; e.preventDefault(); vu = performance.now(); if (e.repeat) return;
    if (f && phase() !== 'defense') { etat.dribble.n++; return; } parCode.set(e.code, k); tenues.add(k);
  };
  const haut = (e) => { const k = parCode.get(e.code); if (k === undefined) return; parCode.delete(e.code); if (![...parCode.values()].includes(k)) tenues.delete(k); }, tout = () => { parCode.clear(); tenues.clear(); };
  addEventListener('keydown', bas); addEventListener('keyup', haut); addEventListener('blur', tout);
  return { etat, tenues, get vu() { return tenues.size ? 1e15 : vu; }, detruire() { tout(); removeEventListener('keydown', bas); removeEventListener('keyup', haut); removeEventListener('blur', tout); } };
}

/** L'anneau du joueur : un trait blanc au sol, et la frappe qu'il charge qui en fait le tour. */
function creerAnneau() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { p: { value: 0 }, o: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float p, o; float trait(float d, float r, float w) { float a = fwidth(d) + 1e-5; return 1. - smoothstep(w * .5 - a, w * .5 + a, abs(d - r)); }
      void main() { float d = length(vP), a = trait(d, .43, .035), t = atan(vP.x, -vP.y) / 6.28318 + .5, b = trait(d, .53, .07) * step(t, p) * step(.01, p), n = max(trait(d, .43, .085), trait(d, .53, .12) * step(.01, p)) * .34; float v = max(a * .92, b), al = (v + n * (1. - v)) * o;
        if (al < .004) discard; gl_FragColor = vec4(vec3(v / max(v + n * (1. - v), 1e-4)), al);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.renderOrder = 2; m.position.y = 0.012; m.frustumCulled = false; return m;
}
/** La flèche de la frappe, celle des matchs (match.js) : où part le tir pendant qu'on le charge. */
function creerFleche() {
  const forme = (b) => { const w = 0.032 + b, hw = 0.13 + b * 1.4, hl = 0.2 + b * 1.2, f = new THREE.Shape(); f.moveTo(-w, -b); f.lineTo(w, -b); f.lineTo(w, 1 - hl * 0.62); f.lineTo(hw, 1 - hl); f.lineTo(0, 1 + b * 1.3); f.lineTo(-hw, 1 - hl); f.lineTo(-w, 1 - hl * 0.62); f.closePath(); return new THREE.ShapeGeometry(f).rotateX(Math.PI / 2); };
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }), g = new THREE.Group(), bord = new THREE.Mesh(forme(0.022), mat(0x000000, 0.55)), plein = new THREE.Mesh(forme(0), mat(0xffffff, 0.92));
  bord.renderOrder = 3; plein.renderOrder = 4; plein.position.y = 0.002; g.add(bord, plein); g.visible = false; return g;
}

/**
 * place : le milieu de la cage et le sens du but à marquer { x, z, ux, uz }, dans la scène ; degage(ax, az, bx, bz, y) : la part
 * libre du chemin de a à b (0 à 1), pour ne pas mettre la caméra dans un mur ; toi : les stats de la carte du joueur (duel.js).
 */
export function jouerDuel({ scene, moi, gens, place, mission, ballon, son, cage, degage = () => 1, reduit = false, toi = null, surEvenement }) {
  const lui = gens[0], { x: X0, z: Z0, ux, uz } = place, R = reperes(place), D = creerDuel({ but: mission.but, niveau: mission.niveau, graine: 1 + Math.floor(Math.random() * 1e9), toi, reduit }), { M, B, cmd } = D;
  const V = () => new THREE.Vector3(), ici = (x, y, z, out) => out.set(X0 - uz * x - ux * z, y + SOL, Z0 + ux * x - uz * z), versMonde3 = (v, out) => R.tourner(v, out);
  lui.arreterPonctuel?.(); lui.mixer.stopAllAction();
  const acteurs = [[MOI, moi], [LUI, lui]].map(([n, p]) => ({ n, p, j: M.joueurs[n], c: confier(p, { reduit, versMonde3 }), I: { x: 0, z: 0, cap: 0 }, x: 1e9, z: 0 })); for (const { p, c } of acteurs) { c.reprendre(); p.racine.rotation.order = 'YXZ'; p.racine.visible = true; }
  // au sol, dans le repère du moteur : l'anneau, la flèche, le point de chute
  const sol = new THREE.Group(), anneau = creerAnneau(), fleche = creerFleche(); sol.position.set(X0, SOL, Z0); sol.rotation.y = R.a; sol.add(anneau, fleche); const chute = creerChute(sol); scene.add(sol);
  const tactile = creerTactile(), touches = creerTouches(() => D.phase); tactile.actif = true;
  const manette = (t) => (touches.vu > tactile.vu ? etatDepuisTouches(touches.tenues, t, touches.etat, M.joueurs[MOI].cap, versEcran) : etatTactile(tactile, t));
  const bi = { x: 0, y: 0, z: 0 }, bv = { x: 0, y: 0, z: 0 }, spectacle = { x: X0, z: Z0 }, axe = V(), pose = V(), q = new THREE.Quaternion(), sons = [];
  cage?.jouer(true); surEvenement({ type: 'depart' });

  // ── la caméra : derrière le joueur, dans l'axe de la cage, sans jamais perdre la balle ; un plan de côté ouvre le duel, un autre va chercher le vainqueur ──
  const fond = Math.min(...[-2.4, 0, 2.4].map((x) => { const a = R.versVille(x, Z), b = R.versVille(x, Z + 7.2); return degage(a.x, a.z, b.x, b.z, 4.4); })), zMax = Z - 0.5 + 7.2 * (fond < 1 ? fond * 0.92 : 1);
  const oeil = V(), mire = V(), vO = V(), vM = V(); let vues = 0, gagnant = null, depuisFin = 0, plan = null;
  /** Devant le vainqueur, là où la cage laisse la place. */
  function devant(I) { for (const e of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) { const a = I.cap + e, x = I.x + Math.sin(a) * 3.3, z = I.z + Math.cos(a) * 3.3; if (Math.abs(x) < X - 0.5 && Math.abs(z) < Z - 0.6) return { x, z }; } return { x: 0, z: 0 }; }
  function filmer(dt, cam) {
    const haut = cam.aspect < 1, J = acteurs[0].I, zr = Math.max(J.z, bi.z), r = haut ? 6.9 : 5.3, manque = Math.max(0, zr + r - zMax), fov = haut ? 64 : 52; let k = 3.6;
    vO.set(J.x * (haut ? 0.8 : 0.6), 3.45 + manque * 0.6, zr + r - manque); vM.set(borne(J.x * 0.7 + bi.x * 0.2, -3.6, 3.6), 0.8, Math.min(zr - 2.6 + manque * 0.4, J.z - 1.2));
    if (gagnant) { depuisFin += dt; if (depuisFin > 0.7 && !reduit) { plan ??= devant(gagnant.I); vO.set(plan.x, 1.4, plan.z); vM.set(gagnant.I.x, 1.12, gagnant.I.z); k = 2.4; } }
    if (!vues++) { if (reduit) { oeil.copy(vO); mire.copy(vM); } else { oeil.set(3.5, 2.1, Math.min(4.6, zMax)); mire.set(-0.3, 0.95, -0.6); } cam.fov = fov; }
    const arrive = reduit ? 1 : adouci(borne((D.T - 0.15) / 1.3, 0, 1)), a = 1 - Math.exp(-dt * k * (0.12 + 0.88 * arrive)); oeil.lerp(vO, a); mire.lerp(vM, a); cam.fov += (fov - cam.fov) * a; ici(oeil.x, oeil.y, oeil.z, cam.position); cam.up.set(0, 1, 0); cam.lookAt(ici(mire.x, mire.y, mire.z, axe));
  }

  return {
    type: 'duel', regle: D, sol: SOL, spectacle, touches,
    /** Ce que lisent les commandes de l'écran (src/app/jouer/tactile.tsx). */
    manette: { tactile, carte: (o) => o, jaugeTactile: () => cmd.p, pause: () => {} },
    avancer(dt, cam) {
      const dits = D.avancer(dt, manette), dts = dt * D.ralenti, porte = porteur(M); balleInterpolee(B, bi); bv.x = bi.x; bv.y = bi.y + DY; bv.z = bi.z;
      // les corps, comme dans un match : posés autour de l'origine le temps du dessin (l'animateur vise la balle, les appuis et la
      // place des pieds par une simple rotation du moteur à la scène), puis portés dans la cage. Restés là-bas, à deux kilomètres de
      // l'origine, leurs jambes se tendaient vers elle à chaque dribble et à chaque frappe
      for (const a of acteurs) {
        const I = a.I, r = a.p.racine; joueurInterpole(B, a.n, I); a.c.cache.saut = Math.hypot(I.x - a.x, I.z - a.z) > 0.8; a.x = I.x; a.z = I.z; r.rotation.set(0, I.cap + R.a, 0);
        versMonde3(pose.set(I.x, 0, I.z), r.position); a.c.anim.maj(etatAnim(M, a.j, I, porte, bv, a.c.cache, RAYON * GROS, DY), dts); ici(I.x, 0, I.z, r.position); r.updateMatrixWorld(true);
      }
      // le ballon
      const w = M.balle.w, vw = Math.hypot(w.x, w.y, w.z); if (vw > 1e-3 && dts > 0) { R.tourner(w, axe).divideScalar(vw); ballon.quaternion.premultiply(q.setFromAxisAngle(axe, (Math.min(vw, 45) * dts) / GROS)); }
      ici(bv.x, bv.y, bv.z, ballon.position); ballon.scale.setScalar(GROS); ballon.visible = true; spectacle.x = ballon.position.x; spectacle.z = ballon.position.z;
      // au sol : l'anneau, la flèche du tir, le point de chute
      const I = acteurs[0].I, vise = M.joueurs[MOI].vise, joue = M.phase === 'jeu', o = anneau.material.uniforms; anneau.position.x = I.x; anneau.position.z = I.z; o.p.value = cmd.p; o.o.value += ((joue ? 1 : 0) - o.o.value) * (1 - Math.exp(-dt * 9)); anneau.visible = o.o.value > 0.01;
      fleche.visible = joue && !!vise; if (fleche.visible) { const a = Math.atan2(vise.x - I.x, vise.z - I.z); fleche.position.set(I.x + Math.sin(a) * 0.45, 0.03, I.z + Math.cos(a) * 0.45); fleche.rotation.y = a; fleche.scale.setScalar(1.1 + 2.6 * Math.max(vise.p, cmd.p)); }
      chute.maj(M, joue, vise?.haut ? vise : null, dt, 1);
      // le bruit du match, sans l'arbitre ; la clameur est celle d'une rue
      if (son && M.evts.length) { const pan = borne(bi.x / 5, -1, 1) * 0.55; son.jouer(planSons(M.evts, M, sons).filter((s) => s.s !== 'sifflet').map((s) => ({ ...s, pan, g: s.s === 'clameur' ? 0.4 : s.g }))); }
      for (const e of dits) { if (e.type === 'fini') gagnant = acteurs[e.gagne ? 0 : 1]; surEvenement({ ...e, a: M.score[0], b: M.score[1] }); }
      filmer(dt, cam);
    },
    finir() {
      touches.detruire(); relacher(tactile); tactile.actif = false; for (const { p, c } of acteurs) { c.liberer(); c.rendre(); p.racine.position.y = 0; }
      scene.remove(sol); sol.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); cage?.jouer(false); ballon.visible = false; poserTerrain('salle');
    },
  };
}
