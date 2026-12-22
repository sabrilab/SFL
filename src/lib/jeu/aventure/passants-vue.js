// Les gens de la ville à l'écran (22/12/2026) : un corps par passant de passants.js, le même que celui des joueurs, une
// tête tirée au hasard, habillé pour la rue. À Roubaix et à Tokyo, c'est l'hiver : manches longues et pantalon ; à Rio, un
// maillot et un short.
//
// Le pantalon n'est pas posé sur le corps : c'est le short, les jambes et les chaussettes du footballeur, amenés à la même
// coupe droite autour de l'os (une seule fois, la géométrie est partagée) et réunis en un seul maillage. Un passant coûte
// ainsi deux dessins de moins qu'un joueur.
//
// Les corps arrivent un par un (pendant la chute, puis en marchant, jamais pendant une frappe) ; les clips ne sont adaptés au
// squelette qu'une fois, pour tous. De loin, on les anime moins souvent ; hors du cadre, plus du tout.
//
// Ceux qui se font des passes jouent avec le corps d'un match : c'est son animateur qui les tient (corps.js, echange.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boneKey } from '../library.js';
import { etatAnim } from '../rendu/etat.js';
import { joueurInterpole } from '../sim/boucle.js';
import { porteur } from '../sim/gestes.js';
import { hasard, tirerApparence } from '../tete-pate.js';
import { confier } from './corps.js';
import { creerJoueur, creerBallon, chausser, POSES } from './joueur.js';
import { auFeminin } from './tenues.js';

const HAUTS = ['rue_gris', 'rue_marine', 'rue_noir', 'rue_creme', 'rue_rouge', 'rue_vert', 'rue_noir', 'rue_moutarde', 'rue_gris', 'rue_marine'];
const TENUES = { nord: HAUTS, tokyo: HAUTS, rio: ['br', 'blancs', 'noirs', 'br2', 'ng', 'blancs', 'ci'] };
// des bas sombres pour la plupart, un jean, un beige de temps en temps ; des baskets blanches ou noires
const BAS = ['#1b1c20', '#23262e', '#2b3448', '#1b1c20', '#34506f', '#3a3b3e', '#6a5f4c', '#15161a'], BASKETS = ['#e9e8e4', '#17171a', '#e9e8e4', '#8d8f94', '#17171a', '#9c2f2a'];
const ABRI = ['rightarm', 'rightforearm', 'righthand'];
// ce que l'animateur des matchs prend dans les captures pour qui joue à deux : ses allures, et ses contrôles les plus rares
const JOUE = ['pret', 'repos', 'marche', 'trot', 'allure', 'run', 'sprint', 'start', 'drib', 'back', 'strafe_l', 'strafe_r', 'stall', 'stall_l', 'shoot2', 'head_std'];
const DEBOUT = ['s_attend', 's_pose', 's_ennui', 's_attend', 's_froid'], VOIT = 92, PAS_LOIN = [[14, 0], [32, 1 / 30], [1e9, 1 / 16]];

// ── le pantalon ──
const lisse = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Le rayon du pantalon (m) à la hauteur h de la jambe (0 : la hanche, 1 : la cheville). */
const coupe = (h) => 0.112 - 0.022 * lisse(0.3, 0.62, h) - 0.01 * lisse(0.62, 0.95, h) + 0.0035 * Math.sin(h * 95) * lisse(0.84, 0.95, h) + 0.003 * Math.sin(h * 62 + 1) * lisse(0.46, 0.5, h) * (1 - lisse(0.54, 0.6, h));
let pantalon = null; // { geo, corps, os, inv } : le maillage du bas, celui du corps sans ses jambes ni sa tête (repliée), et les os du bas, dans l'ordre
let semelle = null; const SEMELLE = 0.014; // la chaussure sans ses crampons (m)
function tailler(maillages) {
  const { short, socks, body } = maillages, axe = new THREE.Vector3(), v = new THREE.Vector3(), q = new THREE.Vector3(), m = new THREE.Matrix4();
  // (chaque pièce n'a que les os dont elle se sert : on réunit leurs listes)
  const os = [], inv = []; for (const o of [body, short, socks]) o.skeleton.bones.forEach((b, k) => { const c = boneKey(b.name); if (!os.includes(c)) { os.push(c); inv.push(o.skeleton.boneInverses[k].clone()); } });
  const ou = (c) => new THREE.Vector3().setFromMatrixPosition(m.copy(inv[os.indexOf(c)]).invert()), cotes = ['left', 'right'].map((c) => ({ H: ou(c + 'upleg'), K: ou(c + 'leg'), A: ou(c + 'foot') }));
  /** Les sommets de la jambe amenés à la coupe ; rend, pour chacun, la part de son poids portée par la jambe. bord(h) : ce qui rentre un peu, là où deux pièces se recouvrent. */
  const amener = (geo, dehors, bord = () => 0) => {
    const P = geo.attributes.position, W = geo.attributes.skinWeight, I = geo.attributes.skinIndex, part = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      const w = [0, 0]; for (let k = 0; k < 4; k++) { const c = os[I.getComponent(i, k)]; if (/^(left|right)(up)?leg$/.test(c)) w[c.startsWith('left') ? 0 : 1] += W.getComponent(i, k); }
      const s = w[0] >= w[1] ? 0 : 1; part[i] = w[s]; if (w[s] < 0.35) continue;
      const { H, K, A } = cotes[s], l1 = H.distanceTo(K), l2 = K.distanceTo(A), u = (l1 + l2) / 0.86; v.fromBufferAttribute(P, i);
      axe.copy(K).sub(H).divideScalar(l1); let t = q.copy(v).sub(H).dot(axe), h = t; q.copy(H).addScaledVector(axe, Math.max(-1, Math.min(l1, t)));
      if (t > l1) { axe.copy(A).sub(K).divideScalar(l2); t = q.copy(v).sub(K).dot(axe); h = l1 + t; q.copy(K).addScaledVector(axe, Math.max(0, t)); }
      h /= l1 + l2; const d = v.clone().sub(q), r = d.length(); if (r < 1e-5) continue; const R = (coupe(h) + dehors - bord(h)) * u, f = lisse(0.35, 0.75, w[s]) * (dehors > 0 ? lisse(0.2, 0.36, h) : 1);
      const cible = dehors <= 0 && h < 0.34 ? Math.min(r, R - 0.012 * u) : R; d.multiplyScalar((r + (cible - r) * f) / r); P.setXYZ(i, q.x + d.x, q.y + d.y, q.z + d.z);
    }
    return part;
  };
  /** Ne garde que les triangles voulus, et que ce qu'il faut pour un maillage uni. */
  const garder = (geo, bon) => { const i0 = geo.index.array, l = []; for (let k = 0; k < i0.length; k += 3) if (bon(i0[k], i0[k + 1], i0[k + 2])) l.push(i0[k], i0[k + 1], i0[k + 2]); geo.setIndex(l); return geo; };
  const nu = (o) => { const g = new THREE.BufferGeometry(), s = o.geometry; for (const n of ['position', 'skinIndex', 'skinWeight']) { const a = s.attributes[n], t = n === 'skinIndex' ? new Uint16Array(a.count * a.itemSize) : new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) t[i * a.itemSize + k] = n === 'skinIndex' ? os.indexOf(boneKey(o.skeleton.bones[a.getComponent(i, k)].name)) : a.getComponent(i, k); g.setAttribute(n, new THREE.BufferAttribute(t, a.itemSize)); } g.setIndex(Array.from(s.index ? s.index.array : { length: s.attributes.position.count }, (x, k) => x ?? k)); return g; };
  const gs = nu(short), gc = nu(socks), gb = nu(body); amener(gs, 0.003); amener(gc, 0, (h) => 0.003 * (1 - lisse(0.658, 0.69, h))); const pb = amener(gb, 0, (h) => 0.006 * lisse(0.6, 0.648, h)), jambe = (a, b, c) => pb[a] >= 0.5 && pb[b] >= 0.5 && pb[c] >= 0.5;
  const geo = mergeGeometries([gs, gc, garder(gb, jambe)]); lisserNormales(geo);
  const corps = body.geometry.clone(); if (!corps.index) corps.setIndex(Array.from({ length: corps.attributes.position.count }, (_, k) => k)); const tete = teteDe(body); garder(corps, (a, b, c) => !jambe(a, b, c) && !(tete[a] && tete[b] && tete[c]));
  return { geo, corps, os, inv };
}
/** Les sommets portés par l'os de la tête seul (elle est repliée : autant ne pas les dessiner). */
function teteDe(o) { const W = o.geometry.attributes.skinWeight, I = o.geometry.attributes.skinIndex, cles = o.skeleton.bones.map((b) => boneKey(b.name)), t = new Uint8Array(W.count); for (let i = 0; i < W.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (!/neck|spine|shoulder|arm|hand|hips|leg|foot|toe/.test(cles[I.getComponent(i, k)])) w += W.getComponent(i, k); t[i] = w > 0.96 ? 1 : 0; } return t; }
/** Des baskets : les crampons de la semelle rabotés. */
function raboter(o) { const g = o.geometry.clone(), P = g.attributes.position, n = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { n[i * 3] = P.getX(i); n[i * 3 + 1] = Math.max(SEMELLE, P.getY(i)); n[i * 3 + 2] = P.getZ(i); } g.setAttribute('position', new THREE.BufferAttribute(n, 3)); return g; }
/** Des normales lisses à travers les coutures (les sommets doublés au même endroit). */
function lisserNormales(geo) {
  const P = geo.attributes.position, idx = geo.index.array, cles = new Map(), qui = new Int32Array(P.count), N = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; if (!cles.has(k)) { cles.set(k, N.length); N.push(new THREE.Vector3()); } qui[i] = cles.get(k); }
  for (let k = 0; k < idx.length; k += 3) { a.fromBufferAttribute(P, idx[k]); b.fromBufferAttribute(P, idx[k + 1]).sub(a); c.fromBufferAttribute(P, idx[k + 2]).sub(a); b.cross(c); for (let j = 0; j < 3; j++) N[qui[idx[k + j]]].add(b); }
  const n = new Float32Array(P.count * 3); for (const v of N) v.normalize(); for (let i = 0; i < P.count; i++) N[qui[i]].toArray(n, i * 3); geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
}
const tissus = new Map();
function mettrePantalon(p, couleur) {
  const m = {}; p.corps.traverse((o) => { if (o.isSkinnedMesh) for (const [k, re] of [['short', /shorts/i], ['socks', /socks/i], ['body', /body/i]]) if (re.test(o.name)) m[k] = o; }); if (!m.short || !m.socks || !m.body) return;
  pantalon ??= tailler(m); if (!tissus.has(couleur)) tissus.set(couleur, new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.92, metalness: 0 }));
  const bas = new THREE.SkinnedMesh(pantalon.geo, tissus.get(couleur).clone()); bas.name = 'pantalon'; { const tous = new Map(); for (const o of [m.body, m.short, m.socks]) for (const b of o.skeleton.bones) tous.set(boneKey(b.name), b); bas.bind(new THREE.Skeleton(pantalon.os.map((c) => tous.get(c)), pantalon.inv), m.short.bindMatrix); } bas.castShadow = true; bas.frustumCulled = false; m.short.parent.add(bas); bas.position.copy(m.short.position); bas.quaternion.copy(m.short.quaternion); bas.scale.copy(m.short.scale);
  m.short.visible = m.socks.visible = false; m.body.geometry = pantalon.corps;
}
function mettreBaskets(p, couleur) { chausser(p, couleur); p.corps.traverse((o) => { if (o.isSkinnedMesh && /shoe/i.test(o.name)) o.geometry = semelle ??= raboter(o); }); p.corps.position.y -= SEMELLE; }

/** scene, monde : ceux de l'histoire ; eclaire(corps) : met un corps sous la lumière de la ville ; F : creerPassants (un nouveau par ville, les corps restent). Rend { arriver, maj, liberer }. */
export function creerVuePassants({ scene, monde = 'nord', graine = 401, reduit = false, eclaire = (p) => p } = {}) {
  const corps = [], balles = [], r = hasard(graine), cadre = new THREE.Frustum(), mat = new THREE.Matrix4(), boule = new THREE.Sphere(); let clips = null, attend = false, fini = false, repos = 0;
  /** Donne ces clips-là à un corps. */
  function apprendre(p, noms) { for (const n of noms) { const c = clips[n]; if (!c || p.actions[n]) continue; const q = p.mixer.clipAction(c); if (!c.userData.loop) { q.setLoop(THREE.LoopOnce, 1); q.clampWhenFinished = true; } p.clips[n] = c; p.actions[n] = q; } }
  /** Le corps suivant. Le premier apporte les clips ; les autres prennent les siens. */
  async function arriver() {
    if (attend || fini) return; attend = true; const k = corps.length;
    try {
      const a = tirerApparence(r), T = TENUES[monde]; if (k % 5 === 1 || k % 5 === 4) auFeminin(a, k);
      const p = await creerJoueur({ apparence: a, tenue: T[k % T.length], numero: null, teteFine: false, packs: clips ? [] : ['player4', 'player', 'public', 'celeb'] }); if (fini) { p.liberer(); return; }
      if (!clips) clips = p.clips; else apprendre(p, ['marche', 'trot', 'jog', 'clapping', ...DEBOUT]);
      if (monde !== 'rio') mettrePantalon(p, BAS[(k * 3) % BAS.length]); mettreBaskets(p, BASKETS[(k * 5 + 1) % BASKETS.length]);
      p.corps.traverse((o) => { if (o.isMesh && /hair|eyelash/i.test(o.name) && o.isSkinnedMesh) o.visible = false; }); // (la vraie tête est repliée : ses cheveux ne se voient pas)
      p.mailles = []; p.corps.traverse((o) => { if (o.isMesh) p.mailles.push(o); }); p.debout = DEBOUT[k % DEBOUT.length]; p.ombre = true; p.acc = r() * 0.05; p.racine.visible = false; p.boucle(p.debout, 0); p.mixer.update(r() * 5); eclaire(p); scene.add(p.racine); corps.push(p);
    } catch (e) { vue.err = String(e?.stack ?? e); /* un corps de moins */ } finally { attend = false; }
  }
  /** Pose et anime chacun ; actif : la rue est à l'écran ; charger : on peut faire venir un corps de plus. */
  function maj(F, dt, cam, { actif = true, charger = true, pluie = 0 } = {}) {
    abris.length = 0;
    const n = F?.gens.length ?? 0; if (F) F.prets = corps.length;
    if (charger && F && corps.length < n && (repos -= dt) <= 0) { repos = 0.12; arriver(); }
    if (actif && F) { cam.updateMatrixWorld(); cadre.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
    for (let i = 0; i < corps.length; i++) {
      const p = corps[i], g = i < n ? F.gens[i] : null; if (!g?.on || !actif) { p.racine.visible = false; continue; }
      const d = Math.hypot(g.x - cam.position.x, 0.9 - cam.position.y, g.z - cam.position.z); boule.center.set(g.x, 0.9, g.z); boule.radius = 1.6;
      // (contre l'œil, on le cache : il boucherait la vue)
      if (!(p.racine.visible = d < VOIT && d > 1.15 && cadre.intersectsSphere(boule))) { p.acc = Math.min(0.3, p.acc + dt); p.echange = null; continue; }
      const pas = PAS_LOIN.find(([m]) => d < m)[1]; p.acc += dt; if (g.u.e) jouer(p, g, pas); else { p.racine.position.set(g.x, 0, g.z); p.racine.rotation.y = g.cap; }
      if (p.ombre !== d < 30) { p.ombre = d < 30; for (const m of p.mailles) m.castShadow = p.ombre; }
      if (g.u.e) continue;
      if (!p.occupe) {
        const nom = g.v > 0.25 ? (g.v > 2 ? (p.actions.trot ? 'trot' : 'jog') : 'marche') : g.etat === 'bravo' && g.delai <= 0 && p.actions.clapping ? 'clapping' : p.debout, a = p.boucle(nom, 0.28);
        if (g.v > 0.25) a?.setEffectiveTimeScale(Math.max(0.6, Math.min(1.6, g.v / (p.vitesseClip(nom) || 1.4))));
      }
      if (p.acc >= pas) { p.update(p.acc); p.acc = 0; if (p.abri > 0.01) p.poser(POSES.abri, p.abri, ABRI); }
      // quand il pleut, trois sur cinq ouvrent leur parapluie (pas ceux qui courent ou qui jouent)
      const veut = pluie > 0.22 + (i % 5) * 0.06 && i % 5 < 3 && g.u.genre !== 'course'; p.abri = Math.max(0, Math.min(1, (p.abri ?? 0) + (veut ? dt : -dt) * 2.2)); if (p.abri > 0.01) { p.os.righthand.getWorldPosition(main); abris.push({ x: main.x, y: main.y, z: main.z, cap: g.cap, no: i, o: p.abri }); }
    }
    // les ballons de ceux qui se font des passes
    const B = F?.balles ?? []; while (balles.length < B.length) { const b = eclaire({ racine: creerBallon() }).racine; scene.add(b); balles.push(b); }
    balles.forEach((m, k) => { const b = B[k], u = b && F.unites.find((q) => q.balle === b); m.visible = !!b?.on && actif && u.i0 + 1 < corps.length && (corps[u.i0].racine.visible || corps[u.i0 + 1].racine.visible); if (!m.visible) return; m.position.set(b.x, b.y, b.z); const w = u.e.rep.tourner(u.e.M.balle.w, axeR), v = w.length(); if (v > 1e-3) m.quaternion.premultiply(tourne.setFromAxisAngle(w.divideScalar(v), Math.min(v, 45) * dt)); });
  }
  /**
   * Un de ceux qui se font des passes, dans l'état où le moteur le tient. Comme dans le un contre un (duel-vue.js) : posé autour de
   * l'origine le temps du dessin (l'animateur ne connaît que des rotations), puis porté dans sa rue ; plus bas de ce que ses baskets ont de moins que des crampons.
   */
  function jouer(p, g, pas) {
    const E = (joue = g.u.e), j = E.eux[g.m], o = p.racine; if (!p.tenu) { apprendre(p, JOUE); p.arreterPonctuel?.(); p.mixer.stopAllAction(); p.tenu = confier(p, { reduit, versMonde3 }); p.tenu.reprendre(); o.rotation.order = 'YXZ'; p.I = { x: 0, z: 0, cap: 0 }; p.ou = { x: 0, z: 0 }; }
    const { I, ou, tenu: { anim, cache } } = p; joueurInterpole(E.B, j.i, I); if (p.echange !== E || Math.hypot(I.x - ou.x, I.z - ou.z) > 0.8) { p.echange = E; cache.saut = true; p.acc = Math.max(p.acc, 1 / 120); } ou.x = I.x; ou.z = I.z;
    if (p.acc >= pas || cache.saut) { o.rotation.set(0, I.cap + E.rep.a, 0); versMonde3(main.set(I.x, 0, I.z), o.position); anim.maj(etatAnim(E.M, j, I, porteur(E.M), E.bi, cache), p.acc); cache.saut = false; p.acc = 0; }
    versMonde3(main.set(I.x, 0, I.z), o.position); o.position.x += E.x; o.position.y = -SEMELLE; o.position.z += E.z; o.updateMatrixWorld(true);
  }
  let joue = null; const versMonde3 = (v, out) => joue.rep.tourner(v, out), tourne = new THREE.Quaternion(), axeR = new THREE.Vector3(), main = new THREE.Vector3(), abris = [];
  const vue = { corps, abris, arriver, maj, liberer() { fini = true; for (const p of corps) { scene.remove(p.racine); p.tenu?.liberer(); p.liberer(); } for (const b of balles) scene.remove(b); } };
  return vue;
}
