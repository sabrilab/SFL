// La balade à l'écran (22/12/2026) : le corps du joueur, animé dans la ville par le même animateur que dans les matchs
// (rendu/animateur.js), son ballon (au pied, à la main, en l'air), et la frappe qui l'emmène : la cloche de points qui montre où
// l'on va pendant la charge, le rond où l'on se posera, puis le fil de lumière tendu entre sa main et le ballon.
import * as THREE from 'three';
import { creerAnimateur } from '../rendu/animateur.js';
import { etatAnim } from '../rendu/etat.js';
import { surArc } from './balade.js';
import { creerColonne } from './ciel.js';
import { FOUILLE, POSES, RAYON, plier } from './joueur.js';

const DROIT = ['rightarm', 'rightforearm', 'righthand'], GROS = 1.12; // (le ballon un peu plus gros que le vrai : on le voit mieux au pied)
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const N_POINTS = 30, N_FIL = 26;

/** La cloche de la frappe qui se charge : des points qui courent vers l'arrivée, un rond posé là où l'on tombera, sa lueur. */
function creerVisee() {
  const g = new THREE.Group(), P = new Float32Array(N_POINTS * 3), A = new Float32Array(N_POINTS), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aA', new THREE.BufferAttribute(A, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uT: { value: 6 }, uC: { value: new THREE.Color('#ffffff') } },
    vertexShader: 'attribute float aA; varying float vA; uniform float uT; void main() { vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = uT * (.65 + .6 * aA); }',
    fragmentShader: 'varying float vA; uniform vec3 uC; void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .36, d) * vA; if (a < .02) discard; gl_FragColor = vec4(uC, a);\n#include <colorspace_fragment>\n }' })); pts.frustumCulled = false; pts.renderOrder = 20;
  const rond = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, fog: false })); rond.renderOrder = 19;
  const coeur = new THREE.Mesh(new THREE.CircleGeometry(0.72, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false, depthTest: false, fog: false })); coeur.renderOrder = 18;
  const lueur = creerColonne('#ffffff'); lueur.material.depthTest = false; lueur.renderOrder = 17; /* (vue à travers les immeubles) */ g.add(pts, rond, coeur, lueur); g.visible = false; const q = { x: 0, y: 0, z: 0 };
  return {
    groupe: g,
    maj(c, cam, T, dpr) {
      g.visible = !!c; if (!c) return; const a = c.a, defile = (T * 1.1) % 1;
      for (let k = 0; k < N_POINTS; k++) { const u = (k + defile) / N_POINTS; surArc(a, u, q); P.set([q.x, q.y + 0.4 * (1 - u), q.z], k * 3); A[k] = Math.min(1, u * 5) * (0.55 + 0.45 * u); }
      geo.attributes.position.needsUpdate = geo.attributes.aA.needsUpdate = true; pts.material.uniforms.uT.value = 7 * dpr;
      const d = Math.hypot(cam.position.x - c.x, cam.position.y - c.y, cam.position.z - c.z), k = Math.max(c.id ? 1.7 : 1.15, d * 0.024) * (1 + 0.06 * Math.sin(T * 7)); rond.position.set(c.x, c.y + 0.08, c.z); rond.scale.setScalar(k); coeur.position.copy(rond.position); coeur.scale.setScalar(k);
      const l = borne(d * 0.008, 0.7, 2.6); lueur.position.set(c.x, c.y, c.z); lueur.scale.set(l, 34, l); lueur.material.uniforms.t.value = T; lueur.material.uniforms.o.value = 0.8;
    },
    liberer() { geo.dispose(); pts.material.dispose(); rond.geometry.dispose(); rond.material.dispose(); coeur.geometry.dispose(); coeur.material.dispose(); lueur.geometry.dispose(); lueur.material.dispose(); },
  };
}

/** Le fil : un ruban de lumière qui part de la main du joueur et suit la course du ballon jusqu'à lui. */
function creerFil() {
  const n = N_FIL + 1, P = new Float32Array(n * 6), U = new Float32Array(n * 4), I = []; for (let k = 0; k < n; k++) { U.set([k / N_FIL, 0, k / N_FIL, 1], k * 4); if (k < N_FIL) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(I);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color('#ffffff') }, uO: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; uniform vec3 uC; uniform float uO, uT; void main() { float b = 1. - abs(vU.y * 2. - 1.), c = pow(b, 1.6) * .55 + smoothstep(.62, .95, b); float p = .82 + .18 * sin(vU.x * 26. - uT * 30.); gl_FragColor = vec4(uC, c * uO * p * (.35 + .65 * vU.x));\n#include <colorspace_fragment>\n }' });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = 12; const q = { x: 0, y: 0, z: 0 }, a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), v = new THREE.Vector3(), pts = Array.from({ length: n }, () => new THREE.Vector3());
  return {
    mesh: m,
    /** main : d'où il part ; balle : où il va ; V : le vol (sa cloche) ; uJ, uB : où en sont le joueur et le ballon dessus. */
    maj(main, balle, V, uJ, uB, cam, T, o, or) {
      m.visible = o > 0.01; if (!m.visible) return; mat.uniforms.uO.value = o; mat.uniforms.uT.value = T; mat.uniforms.uC.value.set(or ? '#ffce6a' : '#ffffff');
      for (let k = 0; k < n; k++) { const f = k / N_FIL, u = uJ + (uB - uJ) * f; surArc(V.b, u, q); pts[k].set(q.x, q.y, q.z); // (il part de la main et finit au ballon : la cloche au milieu)
        const bord = Math.min(1, f * 4), fin = Math.min(1, (1 - f) * 6); pts[k].lerp(main, 1 - bord * bord).lerp(balle, 1 - fin); }
      for (let k = 0; k < n; k++) { a.copy(pts[Math.max(0, k - 1)]); b.copy(pts[Math.min(N_FIL, k + 1)]); t.subVectors(b, a); v.subVectors(cam.position, pts[k]); const d = v.length(); t.cross(v); const l = t.length() || 1, w = (0.02 + 0.06 * (k / N_FIL)) * Math.max(1, d * 0.09); t.multiplyScalar(w / l); P.set([pts[k].x + t.x, pts[k].y + t.y, pts[k].z + t.z, pts[k].x - t.x, pts[k].y - t.y, pts[k].z - t.z], k * 6); }
      geo.attributes.position.needsUpdate = true;
    },
    liberer() { geo.dispose(); mat.dispose(); },
  };
}

/** scene : la rue ; ballon : son maillage (joueur.js creerBallon). habiller(moi) prend un corps (joueur.js creerJoueur) ; rendre() le laisse à d'autres, reprendre() le leur reprend. */
export function creerVueBalade({ scene, ballon, reduit = false }) {
  const visee = creerVisee(), fil = creerFil(); scene.add(visee.groupe, fil.mesh);
  const I = { x: 0, y: 0, z: 0, cap: 0 }, bi = { x: 0, y: 0, z: 0 }, bv = { x: 0, y: 0, z: 0 }, regard = { x: 0, y: 0, z: 0 }, avant = { x: 0, z: 0 }, main = new THREE.Vector3(), coude = new THREE.Vector3(), hanche = new THREE.Vector3(), tmp = new THREE.Vector3(), axe = new THREE.Vector3(), qB = new THREE.Quaternion();
  let moi = null, anim = null, cache = {}, garde = null, tient = 0, vole = 0, tombe = 0, tangage = 0, T = 0, fouille = null; // (fouille : { dose, y, d }, la main tendue vers ce qu'il prend)
  /** Un nouveau corps : l'animateur du match sur ses os, avec ses propres actions (celles du corps restent à la chute, aux petites missions). */
  function habiller(p) {
    moi = p; const mixer = new THREE.AnimationMixer(p.corps), actions = {};
    for (const [n, a] of Object.entries(p.actions)) { const c = mixer.clipAction(a.getClip()); c.loop = a.loop; c.repetitions = a.repetitions; c.clampWhenFinished = a.clampWhenFinished; actions[n] = c; }
    p.poser({}, 1); anim = creerAnimateur({ ...p, mixer, actions }, { reduit, versMonde3: (v, out) => out.set(v.x, v.y, v.z) }); cache = { saut: true }; garde = null; garder();
  }
  // (le mélangeur de three ne réécrit un os que si sa valeur a changé : chacun des deux retrouve donc les os comme il les a laissés)
  const garder = () => { garde = [...moi.rig.bones.values()].map((b) => [b.obj, b.obj.quaternion.clone(), b.obj.position.clone()]); };
  /** Rend le corps à ses propres actions (une petite mission, la chute, la voile) : droit, à sa place. */
  function rendre() {
    if (!moi) return; garder(); moi.mixer.stopAllAction(); moi.poser({}, 1); moi.corps.position.set(0, 0, 0); moi.corps.rotation.set(0, 0, 0); moi.racine.rotation.set(0, moi.racine.rotation.y, 0); moi.boucle('idle', 0); moi.update(0);
    tient = vole = tombe = tangage = 0; visee.groupe.visible = false; fil.mesh.visible = false; ballon.visible = false;
  }
  /** Le reprend à la balade. */
  function reprendre() { if (garde) for (const [o, q, p] of garde) { o.quaternion.copy(q); o.position.copy(p); } moi.corps.rotation.order = 'YXZ'; cache.saut = true; tient = vole = tombe = tangage = 0; }

  /** Une image : B, la balade ; cam, l'œil ; cache le ballon s'il est rangé (ou visible = false : en boutique). */
  function maj(B, dt, cam, dpr, visible = true) {
    T += dt; const M = B.M, j = B.j; B.joueur(I); B.balle(bi); const saute = B.saute || Math.hypot(I.x - avant.x, I.z - avant.z) > 0.8 || B.etat === 'vol'; avant.x = I.x; avant.z = I.z; B.saute = false; cache.saut = saute;
    const k = GROS * borne((M.t - B.apparaitT) * 6, 0.05, 1), dy = RAYON * (GROS - 1), auPied = B.main === 'pied'; bv.x = bi.x; bv.y = bi.y + dy; bv.z = bi.z;
    const V = B.vol, R = moi.racine; R.rotation.order = 'YXZ'; R.position.set(I.x, I.y, I.z); R.rotation.set(0, I.cap, 0);
    // ── le corps, comme dans un match ; il regarde sa balle, ou devant lui quand il ne l'a pas au pied ──
    const e = etatAnim(M, j, I, auPied && Math.hypot(bi.x - I.x, bi.z - I.z) < 1.6 ? j : null, bv, cache, RAYON * GROS, dy + B.hb); regard.x = auPied ? bi.x : I.x + Math.sin(I.cap) * 9; regard.y = auPied ? bi.y - I.y : 1.55; regard.z = auPied ? bi.z : I.z + Math.cos(I.cap) * 9; e.regard = regard; if (!auPied) e.contact = e.touche = null; if (!auPied || B.vitesse() < 0.4) e.calme = 1; anim.maj(e, dt);
    // ── ce que le terrain n'a pas : porter le ballon, tomber d'un toit, être emmené ──
    const vers = (a, b, v) => a + (b - a) * (1 - Math.exp(-dt * v)); tient = vers(tient, B.main === 'main' && !V ? 1 : 0, 14); vole = vers(vole, V?.monte && V.u < 0.93 ? 1 : 0, V ? 11 : 9); tombe = vers(tombe, !B.auSol && !V && B.air > 0.62 ? 1 : 0, 7);
    if (tombe > 0.01) moi.poser(POSES.tombe(T), tombe); if (vole > 0.01) moi.poser(POSES.tire(T, V ? borne(V.v / 90, 0.2, 1) : 0.2), vole); if (tient > 0.01) moi.poser(POSES.tient, tient, DROIT);
    if (fouille) { moi.poser(POSES.fouille(fouille.y, fouille.d, Math.sin(T * 15) * fouille.dose), fouille.dose, FOUILLE); moi.corps.position.y -= plier(fouille.y).bas * fouille.dose; }
    if (vole > 0.01 || tombe > 0.01) { const h = 1 - Math.max(vole, tombe); moi.corps.position.multiplyScalar(h); moi.corps.rotation.x *= h; moi.corps.rotation.z *= h; }
    tangage = vers(tangage, V?.monte ? borne(1.25 - Math.max(0, V.pente) * 0.75, 0.25, 1.45) * (1 - THREE.MathUtils.smoothstep(V.u, 0.8, 0.98)) : 0, V ? 8 : 12); R.rotation.x = tangage;
    if (tombe > 0.01 || vole > 0.01 || tient > 0.01 || tangage > 0.01 || fouille) R.updateMatrixWorld(true);
    // ── le ballon ──
    ballon.visible = visible && B.main !== 'sans'; const wv = M.balle.w, w = Math.hypot(wv.x, wv.y, wv.z); if (w > 1e-3 && auPied && dt > 0) { axe.set(wv.x / w, wv.y / w, wv.z / w); ballon.quaternion.premultiply(qB.setFromAxisAngle(axe, (Math.min(w, 45) * dt) / GROS)); }
    moi.osMonde('righthand', main);
    if (B.main === 'main') { // contre la hanche, sous l'avant-bras ; il y monte en un quart de seconde
      moi.osMonde('rightforearm', coude); moi.osMonde('hips', hanche); tmp.copy(main).lerp(coude, 0.3); axe.set(hanche.x - tmp.x, 0, hanche.z - tmp.z).normalize(); tmp.addScaledVector(axe, RAYON * GROS + 0.02); tmp.y += 0.02;
      const p = B.prise, u = p ? borne((M.t - p.t) / 0.3, 0, 1) : 1; if (u < 1) { const f = u * u * (3 - 2 * u); if (p.vient) { ballon.position.set(p.x, p.y, p.z).lerp(tmp, f); ballon.position.y += Math.sin(Math.PI * u) * 0.35; } else ballon.position.copy(tmp); ballon.scale.setScalar(p.vient ? GROS : GROS * f); } else { ballon.position.copy(tmp); ballon.scale.setScalar(GROS); }
    } else { ballon.position.set(bv.x, bv.y, bv.z); ballon.scale.setScalar(k); }
    // ── la frappe ──
    visee.maj(B.vise, cam, T, dpr);
    if (V) { const u = V.balle ? invU(V) : 1; fil.maj(main, ballon.position, V, V.monte ? V.u : 0, Math.max(u, V.u), cam, T, V.monte ? Math.min(1, (1 - V.u) * 5) : 0.8, B.parfaite); } else fil.mesh.visible = false;
  }
  /** Où en est le ballon sur sa cloche : la part du chemin au sol. */
  const invU = (V) => borne(Math.hypot(bi.x - V.b.x0, bi.z - V.b.z0) / (Math.hypot(V.b.x1 - V.b.x0, V.b.z1 - V.b.z0) || 1), 0, 1);
  return { habiller, rendre, reprendre, maj, I, get vole() { return vole; }, set fouille(f) { fouille = f; }, liberer() { visee.liberer(); fil.liberer(); scene.remove(visee.groupe, fil.mesh); } };
}
